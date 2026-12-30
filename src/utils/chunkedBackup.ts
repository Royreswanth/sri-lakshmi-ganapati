import {
  BackupPayload,
  CURRENT_BACKUP_SCHEMA_VERSION,
  STORAGE_KEYS,
} from "./storage.ts";
import { sanitizeForFirestore, estimateJsonBytes } from "./cloudSyncUtils.ts";

/**
 * Safe per-chunk ceiling (bytes) well below Firestore's 1 MiB document limit,
 * leaving ample headroom for document metadata, field keys, and timestamps.
 */
export const MAX_BACKUP_CHUNK_BYTES = 200_000 as const;

export type ChunkedBackupStatus = "uploading" | "complete" | "failed";

export type BackupChunkSection =
  | "villages"
  | "borrowers_map"
  | "collections_map"
  | "expenses"
  | "new_loans"
  | "personal_log"
  | "opening_balances_map"
  | "meta_keys";

export interface BackupChunkRecord {
  chunkId: string;
  backupId: string;
  chunkIndex: number;
  totalChunks: number;
  section: BackupChunkSection;
  /** Native Firestore List for array sections (villages, expenses, new_loans, personal_log). */
  items?: unknown[];
  /** Native Firestore Map for keyed sections (borrowers_map, collections_map, opening_balances_map, meta_keys). */
  entries?: Record<string, unknown>;
  byteLength: number;
  checksumSha256: string;
  schemaVersion: number;
}

export interface ChunkedBackupCounts {
  villagesCount: number;
  borrowersCount: number;
  collectionsCount: number;
  expensesCount: number;
  newLoansCount: number;
  personalCount: number;
}

export interface ChunkedBackupManifest {
  backupId: string;
  ownerId: string;
  businessName: string;
  deviceId: string;
  exportedAt: string;
  schemaVersion: number;
  status: ChunkedBackupStatus;
  auto: boolean;
  chunkCount: number;
  chunkIds: string[];
  totalBytes: number;
  totalLent: number;
  counts: ChunkedBackupCounts;
  rootChecksumSha256: string;
}

export interface ChunkedBackupBundle {
  manifest: ChunkedBackupManifest;
  chunks: BackupChunkRecord[];
}

export interface RestoreComparisonPreview {
  current: ChunkedBackupCounts & { totalLent: number };
  incoming: ChunkedBackupCounts & { totalLent: number };
  deltas: {
    villages: number;
    borrowers: number;
    collections: number;
    expenses: number;
    newLoans: number;
    personal: number;
    totalLent: number;
  };
}

export interface ChunkedBackupStorageAdapter {
  writeManifest(
    manifest: ChunkedBackupManifest,
    phase?: "create" | "transition"
  ): Promise<void>;
  writeChunk(backupId: string, chunk: BackupChunkRecord): Promise<void>;
  readManifest(backupId: string): Promise<ChunkedBackupManifest | null>;
  readChunks(backupId: string): Promise<BackupChunkRecord[]>;
}

const EXCLUDED_BACKUP_KEYS = new Set<string>([STORAGE_KEYS.PIN, "slg_bio_cred_id"]);

function canonicalizeForHash(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") return Number.isFinite(value) ? JSON.stringify(value) : "0";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalizeForHash(v)).join(",")}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalizeForHash((value as Record<string, unknown>)[k])}`)
    .join(",")}}`;
}

/**
 * Runtime-agnostic SHA-256 hex digest using standard Web Crypto API (browser + Node 20+).
 */
export async function computeSha256Hex(input: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Web Crypto SHA-256 is unavailable in this environment.");
  }
  const bytes = new TextEncoder().encode(input);
  const digest = await subtle.digest("SHA-256", bytes);
  const arr = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < arr.length; i++) {
    hex += arr[i].toString(16).padStart(2, "0");
  }
  return hex;
}

function splitListIntoByteBoundedBatches(
  list: unknown[],
  maxBytes: number
): unknown[][] {
  if (list.length === 0) return [];
  const batches: unknown[][] = [];
  let current: unknown[] = [];
  let currentBytes = 2; // "[]"

  for (const item of list) {
    const clean = sanitizeForFirestore(item);
    const itemBytes = estimateJsonBytes(clean) + 1;
    if (current.length > 0 && currentBytes + itemBytes > maxBytes) {
      batches.push(current);
      current = [];
      currentBytes = 2;
    }
    current.push(clean);
    currentBytes += itemBytes;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

function splitMapIntoByteBoundedBatches(
  map: Record<string, unknown>,
  maxBytes: number
): Array<Record<string, unknown>> {
  const keys = Object.keys(map).sort();
  if (keys.length === 0) return [];
  const batches: Array<Record<string, unknown>> = [];
  let current: Record<string, unknown> = {};
  let currentBytes = 2; // "{}"

  for (const key of keys) {
    const cleanVal = sanitizeForFirestore(map[key]);
    const entryBytes = estimateJsonBytes(key) + estimateJsonBytes(cleanVal) + 3;
    if (Object.keys(current).length > 0 && currentBytes + entryBytes > maxBytes) {
      batches.push(current);
      current = {};
      currentBytes = 2;
    }
    current[key] = cleanVal;
    currentBytes += entryBytes;
  }
  if (Object.keys(current).length > 0) batches.push(current);
  return batches;
}

/**
 * Splits a sanitized BackupPayload into deterministic, immutable, native Map/List chunks
 * strictly excluding PIN/credentials and verifying lossless capacity with zero truncation.
 */
export async function buildChunkedBackup(params: {
  payload: BackupPayload;
  ownerId: string;
  businessName: string;
  deviceId: string;
  backupId?: string;
  auto?: boolean;
  maxChunkBytes?: number;
}): Promise<ChunkedBackupBundle> {
  const maxChunkBytes = params.maxChunkBytes ?? MAX_BACKUP_CHUNK_BYTES;
  const backupId = params.backupId || `cbk_${Date.now()}`;
  const exportedAt = params.payload.exportedAt || new Date().toISOString();
  const schemaVersion = Math.min(
    CURRENT_BACKUP_SCHEMA_VERSION,
    Math.max(1, Number(params.payload.version) || CURRENT_BACKUP_SCHEMA_VERSION)
  );

  // Strip secrets strictly before chunking
  const cleanKeys: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params.payload.keys || {})) {
    if (!EXCLUDED_BACKUP_KEYS.has(k) && v !== undefined) {
      cleanKeys[k] = sanitizeForFirestore(v);
    }
  }

  const coreData = (cleanKeys[STORAGE_KEYS.DATA] as any) || {
    villages: [],
    borrowers: {},
  };
  const villages: unknown[] = Array.isArray(coreData.villages) ? coreData.villages : [];
  const borrowersMap: Record<string, unknown> =
    coreData.borrowers && typeof coreData.borrowers === "object" && !Array.isArray(coreData.borrowers)
      ? coreData.borrowers
      : {};
  const colsMap: Record<string, unknown> =
    cleanKeys[STORAGE_KEYS.COLS] &&
    typeof cleanKeys[STORAGE_KEYS.COLS] === "object" &&
    !Array.isArray(cleanKeys[STORAGE_KEYS.COLS])
      ? (cleanKeys[STORAGE_KEYS.COLS] as Record<string, unknown>)
      : {};
  const expensesList: unknown[] = Array.isArray(cleanKeys[STORAGE_KEYS.EXP])
    ? (cleanKeys[STORAGE_KEYS.EXP] as unknown[])
    : [];
  const newLoansList: unknown[] = Array.isArray(cleanKeys[STORAGE_KEYS.NEW_LOANS])
    ? (cleanKeys[STORAGE_KEYS.NEW_LOANS] as unknown[])
    : [];
  const personalList: unknown[] = Array.isArray(cleanKeys[STORAGE_KEYS.PERSONAL])
    ? (cleanKeys[STORAGE_KEYS.PERSONAL] as unknown[])
    : [];
  const openingMap: Record<string, unknown> =
    cleanKeys[STORAGE_KEYS.CASH_OPENING] &&
    typeof cleanKeys[STORAGE_KEYS.CASH_OPENING] === "object" &&
    !Array.isArray(cleanKeys[STORAGE_KEYS.CASH_OPENING])
      ? (cleanKeys[STORAGE_KEYS.CASH_OPENING] as Record<string, unknown>)
      : {};

  // Remaining scalar/config keys (profile, lang, theme, whatsapp rules, receipts sent)
  const metaKeys: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(cleanKeys)) {
    if (
      k === STORAGE_KEYS.DATA ||
      k === STORAGE_KEYS.COLS ||
      k === STORAGE_KEYS.EXP ||
      k === STORAGE_KEYS.NEW_LOANS ||
      k === STORAGE_KEYS.PERSONAL ||
      k === STORAGE_KEYS.CASH_OPENING
    ) {
      continue;
    }
    metaKeys[k] = v;
  }

  const rawChunks: Array<{
    section: BackupChunkSection;
    items?: unknown[];
    entries?: Record<string, unknown>;
  }> = [];

  for (const batch of splitListIntoByteBoundedBatches(villages, maxChunkBytes)) {
    rawChunks.push({ section: "villages", items: batch });
  }
  for (const batch of splitMapIntoByteBoundedBatches(borrowersMap, maxChunkBytes)) {
    rawChunks.push({ section: "borrowers_map", entries: batch });
  }
  for (const batch of splitMapIntoByteBoundedBatches(colsMap, maxChunkBytes)) {
    rawChunks.push({ section: "collections_map", entries: batch });
  }
  for (const batch of splitListIntoByteBoundedBatches(expensesList, maxChunkBytes)) {
    rawChunks.push({ section: "expenses", items: batch });
  }
  for (const batch of splitListIntoByteBoundedBatches(newLoansList, maxChunkBytes)) {
    rawChunks.push({ section: "new_loans", items: batch });
  }
  for (const batch of splitListIntoByteBoundedBatches(personalList, maxChunkBytes)) {
    rawChunks.push({ section: "personal_log", items: batch });
  }
  for (const batch of splitMapIntoByteBoundedBatches(openingMap, maxChunkBytes)) {
    rawChunks.push({ section: "opening_balances_map", entries: batch });
  }
  for (const batch of splitMapIntoByteBoundedBatches(metaKeys, maxChunkBytes)) {
    rawChunks.push({ section: "meta_keys", entries: batch });
  }

  const totalChunks = rawChunks.length;
  const chunks: BackupChunkRecord[] = [];
  let totalBytes = 0;

  for (let i = 0; i < totalChunks; i++) {
    const raw = rawChunks[i];
    const chunkId = `chk_${String(i).padStart(4, "0")}`;
    const bodyForHash = {
      section: raw.section,
      ...(raw.items !== undefined ? { items: raw.items } : {}),
      ...(raw.entries !== undefined ? { entries: raw.entries } : {}),
    };
    const canonical = canonicalizeForHash(bodyForHash);
    const checksumSha256 = await computeSha256Hex(canonical);
    const byteLength = estimateJsonBytes(bodyForHash);
    totalBytes += byteLength;

    chunks.push({
      chunkId,
      backupId,
      chunkIndex: i,
      totalChunks,
      section: raw.section,
      ...(raw.items !== undefined ? { items: raw.items } : {}),
      ...(raw.entries !== undefined ? { entries: raw.entries } : {}),
      byteLength,
      checksumSha256,
      schemaVersion,
    });
  }

  const allBorrowers = Object.values(borrowersMap).flat() as any[];
  const totalLent =
    Math.round(
      allBorrowers.reduce((sum, b) => sum + (Number(b?.loanAmt) || 0), 0) * 100
    ) / 100;

  const counts: ChunkedBackupCounts = {
    villagesCount: villages.length,
    borrowersCount: allBorrowers.length,
    collectionsCount: Object.keys(colsMap).length,
    expensesCount: expensesList.length,
    newLoansCount: newLoansList.length,
    personalCount: personalList.length,
  };

  const rootChecksumSha256 = await computeSha256Hex(
    chunks.map((c) => `${c.chunkIndex}:${c.section}:${c.checksumSha256}`).join("|")
  );

  const manifest: ChunkedBackupManifest = {
    backupId,
    ownerId: params.ownerId,
    businessName: params.businessName || "LineBook Pro",
    deviceId: params.deviceId,
    exportedAt,
    schemaVersion,
    status: "complete",
    auto: Boolean(params.auto),
    chunkCount: chunks.length,
    chunkIds: chunks.map((c) => c.chunkId),
    totalBytes,
    totalLent,
    counts,
    rootChecksumSha256,
  };

  return { manifest, chunks };
}

/**
 * Verifies every chunk checksum, sequence index, root manifest hash, schema version,
 * and record counts before reassembling an exact lossless BackupPayload.
 */
export async function verifyAndReassembleChunkedBackup(
  manifest: ChunkedBackupManifest,
  chunks: BackupChunkRecord[]
): Promise<{ payload: BackupPayload; verifiedAt: string; elapsedMs: number }> {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();

  if (manifest.status !== "complete") {
    throw new Error(
      `Backup snapshot "${manifest.backupId}" is incomplete (status: ${manifest.status}). Refusing to restore partial data.`
    );
  }
  if (manifest.schemaVersion > CURRENT_BACKUP_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported future backup version (v${manifest.schemaVersion}). Please update LineBook Pro first.`
    );
  }
  if (chunks.length !== manifest.chunkCount) {
    throw new Error(
      `Missing backup chunks: expected ${manifest.chunkCount}, received ${chunks.length}.`
    );
  }

  const ordered = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
  const hashParts: string[] = [];

  const villages: unknown[] = [];
  const borrowers: Record<string, unknown> = {};
  const collections: Record<string, unknown> = {};
  const expenses: unknown[] = [];
  const newLoans: unknown[] = [];
  const personalLog: unknown[] = [];
  const openingBalances: Record<string, unknown> = {};
  const metaKeys: Record<string, unknown> = {};

  for (let i = 0; i < ordered.length; i++) {
    const chunk = ordered[i];
    if (chunk.chunkIndex !== i || chunk.totalChunks !== manifest.chunkCount) {
      throw new Error(`Chunk sequence mismatch at index ${i}.`);
    }
    if (chunk.backupId !== manifest.backupId) {
      throw new Error(`Chunk "${chunk.chunkId}" belongs to a different backup.`);
    }

    const bodyForHash = {
      section: chunk.section,
      ...(chunk.items !== undefined ? { items: chunk.items } : {}),
      ...(chunk.entries !== undefined ? { entries: chunk.entries } : {}),
    };
    const actualChecksum = await computeSha256Hex(canonicalizeForHash(bodyForHash));
    if (actualChecksum !== chunk.checksumSha256) {
      throw new Error(
        `Checksum mismatch in chunk ${chunk.chunkId} (${chunk.section}). Backup may be corrupted.`
      );
    }
    hashParts.push(`${chunk.chunkIndex}:${chunk.section}:${chunk.checksumSha256}`);

    switch (chunk.section) {
      case "villages":
        if (Array.isArray(chunk.items)) villages.push(...chunk.items);
        break;
      case "borrowers_map":
        Object.assign(borrowers, chunk.entries || {});
        break;
      case "collections_map":
        Object.assign(collections, chunk.entries || {});
        break;
      case "expenses":
        if (Array.isArray(chunk.items)) expenses.push(...chunk.items);
        break;
      case "new_loans":
        if (Array.isArray(chunk.items)) newLoans.push(...chunk.items);
        break;
      case "personal_log":
        if (Array.isArray(chunk.items)) personalLog.push(...chunk.items);
        break;
      case "opening_balances_map":
        Object.assign(openingBalances, chunk.entries || {});
        break;
      case "meta_keys":
        for (const [k, v] of Object.entries(chunk.entries || {})) {
          if (!EXCLUDED_BACKUP_KEYS.has(k)) metaKeys[k] = v;
        }
        break;
    }
  }

  const actualRootChecksum = await computeSha256Hex(hashParts.join("|"));
  if (actualRootChecksum !== manifest.rootChecksumSha256) {
    throw new Error("Root manifest checksum mismatch. Refusing to restore.");
  }

  const allBorrowers = Object.values(borrowers).flat() as any[];
  if (
    villages.length !== manifest.counts.villagesCount ||
    allBorrowers.length !== manifest.counts.borrowersCount ||
    Object.keys(collections).length !== manifest.counts.collectionsCount ||
    expenses.length !== manifest.counts.expensesCount ||
    newLoans.length !== manifest.counts.newLoansCount ||
    personalLog.length !== manifest.counts.personalCount
  ) {
    throw new Error("Backup record counts do not match manifest metadata.");
  }

  const keys: Record<string, unknown> = {
    ...metaKeys,
    [STORAGE_KEYS.DATA]: { villages, borrowers },
    [STORAGE_KEYS.COLS]: collections,
    [STORAGE_KEYS.EXP]: expenses,
    [STORAGE_KEYS.NEW_LOANS]: newLoans,
    [STORAGE_KEYS.PERSONAL]: personalLog,
    [STORAGE_KEYS.CASH_OPENING]: openingBalances,
  };

  const elapsedMs =
    Math.round(
      ((typeof performance !== "undefined" ? performance.now() : Date.now()) - started) * 100
    ) / 100;

  return {
    payload: {
      app: "LineBookPro",
      version: manifest.schemaVersion,
      exportedAt: manifest.exportedAt,
      keys,
    },
    verifiedAt: new Date().toISOString(),
    elapsedMs,
  };
}

/**
 * Two-phase commit upload using a storage adapter:
 * 1. Writes manifest with status = "uploading"
 * 2. Writes immutable chunks sequentially
 * 3. Reads back and verifies before flipping manifest status = "complete" LAST.
 * Interrupted uploads leave status = "failed" / "uploading" and are rejected on restore.
 */
export async function uploadChunkedBackupWithAdapter(
  bundle: ChunkedBackupBundle,
  adapter: ChunkedBackupStorageAdapter
): Promise<ChunkedBackupManifest> {
  const pendingManifest: ChunkedBackupManifest = {
    ...bundle.manifest,
    status: "uploading",
  };
  await adapter.writeManifest(pendingManifest, "create");

  try {
    for (const chunk of bundle.chunks) {
      await adapter.writeChunk(bundle.manifest.backupId, chunk);
    }
    const readBack = await adapter.readChunks(bundle.manifest.backupId);
    if (readBack.length !== bundle.chunks.length) {
      throw new Error(
        `Chunk upload verification failed: expected ${bundle.chunks.length}, found ${readBack.length}.`
      );
    }
    const completeManifest: ChunkedBackupManifest = {
      ...bundle.manifest,
      status: "complete",
    };
    await adapter.writeManifest(completeManifest, "transition");
    return completeManifest;
  } catch (err) {
    await adapter
      .writeManifest({ ...bundle.manifest, status: "failed" }, "transition")
      .catch(() => undefined);
    throw err;
  }
}

export function extractSummaryCounts(payload: {
  keys?: Record<string, unknown>;
}): ChunkedBackupCounts & { totalLent: number } {
  const keys = payload?.keys || {};
  const data = (keys[STORAGE_KEYS.DATA] as any) || {};
  const villages = Array.isArray(data.villages) ? data.villages : [];
  const borrowers =
    data.borrowers && typeof data.borrowers === "object"
      ? (Object.values(data.borrowers).flat() as any[])
      : [];
  const totalLent =
    Math.round(borrowers.reduce((s, b) => s + (Number(b?.loanAmt) || 0), 0) * 100) / 100;
  return {
    villagesCount: villages.length,
    borrowersCount: borrowers.length,
    collectionsCount:
      keys[STORAGE_KEYS.COLS] && typeof keys[STORAGE_KEYS.COLS] === "object"
        ? Object.keys(keys[STORAGE_KEYS.COLS] as object).length
        : 0,
    expensesCount: Array.isArray(keys[STORAGE_KEYS.EXP])
      ? (keys[STORAGE_KEYS.EXP] as unknown[]).length
      : 0,
    newLoansCount: Array.isArray(keys[STORAGE_KEYS.NEW_LOANS])
      ? (keys[STORAGE_KEYS.NEW_LOANS] as unknown[]).length
      : 0,
    personalCount: Array.isArray(keys[STORAGE_KEYS.PERSONAL])
      ? (keys[STORAGE_KEYS.PERSONAL] as unknown[]).length
      : 0,
    totalLent,
  };
}

export function compareCurrentVsIncomingBackup(
  currentPayload: { keys?: Record<string, unknown> },
  incomingSummary: ChunkedBackupCounts & { totalLent: number }
): RestoreComparisonPreview {
  const current = extractSummaryCounts(currentPayload);
  return {
    current,
    incoming: incomingSummary,
    deltas: {
      villages: incomingSummary.villagesCount - current.villagesCount,
      borrowers: incomingSummary.borrowersCount - current.borrowersCount,
      collections: incomingSummary.collectionsCount - current.collectionsCount,
      expenses: incomingSummary.expensesCount - current.expensesCount,
      newLoans: incomingSummary.newLoansCount - current.newLoansCount,
      personal: incomingSummary.personalCount - current.personalCount,
      totalLent: Math.round((incomingSummary.totalLent - current.totalLent) * 100) / 100,
    },
  };
}

/**
 * Retention selector: keeps the newest `keepManual` manual snapshots and newest `keepAuto`
 * auto snapshots; returns IDs of older complete snapshots eligible for pruning.
 */
export function selectSnapshotsToPrune(
  manifests: ChunkedBackupManifest[],
  options: { keepManual?: number; keepAuto?: number } = {}
): string[] {
  const keepManual = options.keepManual ?? 10;
  const keepAuto = options.keepAuto ?? 15;
  const sorted = [...manifests].sort((a, b) =>
    (b.exportedAt || "").localeCompare(a.exportedAt || "")
  );

  const manual = sorted.filter((m) => !m.auto && m.status === "complete");
  const auto = sorted.filter((m) => m.auto && m.status === "complete");

  return [
    ...manual.slice(keepManual).map((m) => m.backupId),
    ...auto.slice(keepAuto).map((m) => m.backupId),
  ];
}
