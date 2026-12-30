import { STORAGE_KEYS, BackupPayload } from "./storage.ts";
import { isValidIsoDate } from "./dateUtils.ts";

export const CURRENT_REPO_SCHEMA_VERSION = 3 as const;
export const INDEXED_DB_NAME = "LineBookProVaultDB";
export const INDEXED_DB_VERSION = 1;

export const REPO_STORES = [
  "ledger",
  "drafts",
  "audit_log",
  "sync_outbox",
  "meta",
  "recovery",
  "restore_staging",
] as const;

export type RepoStoreName = (typeof REPO_STORES)[number];

export type SyncOutboxStatus =
  | "local"
  | "queued"
  | "syncing"
  | "confirmed"
  | "conflict";

export const SYNC_STATUS_LABELS: Record<
  SyncOutboxStatus,
  { en: string; te: string; tone: "neutral" | "amber" | "blue" | "green" | "red" }
> = {
  local: { en: "Saved on this phone", te: "ఫోన్‌లో సేవ్ అయింది", tone: "neutral" },
  queued: { en: "Queued for backup", te: "క్యూలో ఉంది", tone: "amber" },
  syncing: { en: "Syncing…", te: "సింక్ అవుతోంది…", tone: "blue" },
  confirmed: { en: "Confirmed", te: "నిర్ధారించబడింది", tone: "green" },
  conflict: { en: "Conflict — review", te: "విభేదం / Conflict", tone: "red" },
};

export interface RepoNamespace {
  businessId: string;
  userId: string;
  deviceId: string;
}

export interface DraftScope {
  businessId: string;
  operatorId: string;
  sheetDate: string;
  loanCycle: string;
}

export interface AuditEvent {
  auditId: string;
  namespace: string;
  actorId: string;
  deviceId: string;
  action: string;
  refKeys: string[];
  reason: string;
  revision: number;
  createdAt: string;
}

export interface SyncOutboxItem {
  opId: string;
  namespace: string;
  action: string;
  keysAffected: string[];
  status: SyncOutboxStatus;
  attempts: number;
  nextRetryAt: string | null;
  lastError?: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface RepoMetaRecord {
  namespace: string;
  schemaVersion: number;
  revision: number;
  deviceId: string;
  businessId: string;
  userId: string;
  migratedFromLegacyAt: string | null;
  lastConfirmedBackupAt: string | null;
  lastLocalDownloadAt: string | null;
  lastCloudAuthAt: string | null;
  lastRestoredAt: string | null;
  cloudOptOut: boolean;
  updatedAt: string;
}

export interface RecoverySnapshotRecord {
  recoveryId: string;
  namespace: string;
  reason: "pre_migration" | "pre_restore" | "manual";
  schemaVersion: number;
  revision: number;
  createdAt: string;
  keys: Record<string, unknown>;
}

export interface DraftRecord {
  draftKey: string;
  scope: DraftScope;
  payload: unknown;
  updatedAt: string;
}

export interface RepoTransactionContext {
  get<T = unknown>(store: RepoStoreName, key: string): Promise<T | undefined>;
  put(store: RepoStoreName, key: string, value: unknown): Promise<void>;
  delete(store: RepoStoreName, key: string): Promise<void>;
  getAllEntries<T = unknown>(store: RepoStoreName): Promise<Array<[string, T]>>;
  clearStore(store: RepoStoreName): Promise<void>;
}

export interface TransactionalKvBackend {
  readonly kind: "indexeddb" | "memory";
  runTransaction<T>(
    stores: readonly RepoStoreName[],
    mode: "readonly" | "readwrite",
    fn: (tx: RepoTransactionContext) => Promise<T>
  ): Promise<T>;
}

export class StaleRevisionError extends Error {
  readonly expectedRevision: number;
  readonly actualRevision: number;
  constructor(expectedRevision: number, actualRevision: number) {
    super(
      `Stale ledger tab detected: expected revision ${expectedRevision}, but current revision is ${actualRevision}. Refresh before saving.`
    );
    this.name = "StaleRevisionError";
    this.expectedRevision = expectedRevision;
    this.actualRevision = actualRevision;
  }
}

export class UnsupportedSchemaVersionError extends Error {
  readonly version: number;
  constructor(version: number) {
    super(
      `Unsupported future schema version (v${version}). Max supported version is v${CURRENT_REPO_SCHEMA_VERSION}.`
    );
    this.name = "UnsupportedSchemaVersionError";
    this.version = version;
  }
}

function deepClone<T>(val: T): T {
  if (val === undefined) return undefined as unknown as T;
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(val);
    } catch {
      // Fall back to JSON clone for plain objects containing non-cloneables
    }
  }
  return JSON.parse(JSON.stringify(val)) as T;
}

/**
 * Deterministic in-memory transactional KV backend with full atomic rollback on error.
 * Used in Node unit tests and as fallback when IndexedDB is unavailable.
 */
export class InMemoryTransactionalBackend implements TransactionalKvBackend {
  readonly kind = "memory" as const;
  private stores: Map<RepoStoreName, Map<string, unknown>> = new Map();
  private txQueue: Promise<unknown> = Promise.resolve();

  constructor() {
    for (const s of REPO_STORES) {
      this.stores.set(s, new Map());
    }
  }

  async runTransaction<T>(
    stores: readonly RepoStoreName[],
    mode: "readonly" | "readwrite",
    fn: (tx: RepoTransactionContext) => Promise<T>
  ): Promise<T> {
    const exec = async (): Promise<T> => {
      const allowed = new Set(stores);
      // Capture per-store snapshots before mutating so any thrown error rolls back atomically.
      const snapshots = new Map<RepoStoreName, Map<string, unknown>>();
      if (mode === "readwrite") {
        for (const name of stores) {
          const current = this.stores.get(name)!;
          const snap = new Map<string, unknown>();
          for (const [k, v] of current.entries()) {
            snap.set(k, deepClone(v));
          }
          snapshots.set(name, snap);
        }
      }

      const ctx: RepoTransactionContext = {
        get: async <R = unknown>(store: RepoStoreName, key: string): Promise<R | undefined> => {
          if (!allowed.has(store)) {
            throw new Error(`Store "${store}" is not included in transaction scope.`);
          }
          const map = this.stores.get(store)!;
          if (!map.has(key)) return undefined;
          return deepClone(map.get(key)) as R;
        },
        put: async (store: RepoStoreName, key: string, value: unknown): Promise<void> => {
          if (mode !== "readwrite") {
            throw new Error(`Cannot write to "${store}" in readonly transaction.`);
          }
          if (!allowed.has(store)) {
            throw new Error(`Store "${store}" is not included in transaction scope.`);
          }
          this.stores.get(store)!.set(key, deepClone(value));
        },
        delete: async (store: RepoStoreName, key: string): Promise<void> => {
          if (mode !== "readwrite") {
            throw new Error(`Cannot delete from "${store}" in readonly transaction.`);
          }
          if (!allowed.has(store)) {
            throw new Error(`Store "${store}" is not included in transaction scope.`);
          }
          this.stores.get(store)!.delete(key);
        },
        getAllEntries: async <R = unknown>(
          store: RepoStoreName
        ): Promise<Array<[string, R]>> => {
          if (!allowed.has(store)) {
            throw new Error(`Store "${store}" is not included in transaction scope.`);
          }
          const out: Array<[string, R]> = [];
          for (const [k, v] of this.stores.get(store)!.entries()) {
            out.push([k, deepClone(v) as R]);
          }
          return out;
        },
        clearStore: async (store: RepoStoreName): Promise<void> => {
          if (mode !== "readwrite") {
            throw new Error(`Cannot clear "${store}" in readonly transaction.`);
          }
          if (!allowed.has(store)) {
            throw new Error(`Store "${store}" is not included in transaction scope.`);
          }
          this.stores.get(store)!.clear();
        },
      };

      try {
        return await fn(ctx);
      } catch (err) {
        if (mode === "readwrite") {
          for (const [name, snap] of snapshots.entries()) {
            this.stores.set(name, snap);
          }
        }
        throw err;
      }
    };

    const next = this.txQueue.then(exec, exec);
    this.txQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}

function idbRequestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB request failed"));
  });
}

/**
 * Real browser IndexedDB transactional backend using multi-store readwrite transactions.
 */
export class IndexedDbBackend implements TransactionalKvBackend {
  readonly kind = "indexeddb" as const;
  private dbPromise: Promise<IDBDatabase> | null = null;
  private readonly dbName: string;

  constructor(dbName = INDEXED_DB_NAME) {
    this.dbName = dbName;
  }

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB is not available in this environment."));
        return;
      }
      const req = indexedDB.open(this.dbName, INDEXED_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const storeName of REPO_STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName);
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () =>
        reject(req.error || new Error("Failed to open IndexedDB vault."));
    });
    return this.dbPromise;
  }

  async runTransaction<T>(
    stores: readonly RepoStoreName[],
    mode: "readonly" | "readwrite",
    fn: (tx: RepoTransactionContext) => Promise<T>
  ): Promise<T> {
    const db = await this.open();
    const idbTx = db.transaction([...stores], mode);
    const completion = new Promise<void>((resolve, reject) => {
      idbTx.oncomplete = () => resolve();
      idbTx.onerror = () => reject(idbTx.error || new Error("IndexedDB transaction failed"));
      idbTx.onabort = () => reject(idbTx.error || new Error("IndexedDB transaction aborted"));
    });

    const ctx: RepoTransactionContext = {
      get: async <R = unknown>(store: RepoStoreName, key: string): Promise<R | undefined> => {
        const os = idbTx.objectStore(store);
        return (await idbRequestToPromise(os.get(key))) as R | undefined;
      },
      put: async (store: RepoStoreName, key: string, value: unknown): Promise<void> => {
        const os = idbTx.objectStore(store);
        await idbRequestToPromise(os.put(deepClone(value), key));
      },
      delete: async (store: RepoStoreName, key: string): Promise<void> => {
        const os = idbTx.objectStore(store);
        await idbRequestToPromise(os.delete(key));
      },
      getAllEntries: async <R = unknown>(
        store: RepoStoreName
      ): Promise<Array<[string, R]>> => {
        const os = idbTx.objectStore(store);
        const [keys, values] = await Promise.all([
          idbRequestToPromise(os.getAllKeys()),
          idbRequestToPromise(os.getAll()),
        ]);
        const out: Array<[string, R]> = [];
        for (let i = 0; i < keys.length; i++) {
          out.push([String(keys[i]), values[i] as R]);
        }
        return out;
      },
      clearStore: async (store: RepoStoreName): Promise<void> => {
        const os = idbTx.objectStore(store);
        await idbRequestToPromise(os.clear());
      },
    };

    try {
      const result = await fn(ctx);
      await completion;
      return result;
    } catch (err) {
      try {
        idbTx.abort();
      } catch {
        // Transaction may already be aborted/finished
      }
      await completion.catch(() => undefined);
      throw err;
    }
  }
}

export function namespaceKey(ns: RepoNamespace): string {
  const b = (ns.businessId || "default_biz").replace(/[:\s]+/g, "_");
  const u = (ns.userId || "local_owner").replace(/[:\s]+/g, "_");
  return `${b}::${u}`;
}

export function scopeLedgerKey(ns: RepoNamespace, storeKey: string): string {
  return `${namespaceKey(ns)}::${storeKey}`;
}

export function scopeDraftKey(scope: DraftScope): string {
  const clean = (s: string) => (s || "default").replace(/[:\s]+/g, "_");
  return `draft::${clean(scope.businessId)}::${clean(scope.operatorId)}::${clean(scope.sheetDate)}::${clean(scope.loanCycle)}`;
}

const VALID_EXPENSE_CATS = new Set(["travel", "food", "rent", "fuel", "other"]);
const VALID_DAYS = new Set([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

export interface MigrationDryRunReport {
  ok: boolean;
  sourceVersion: number;
  targetVersion: number;
  counts: {
    villages: number;
    borrowers: number;
    collections: number;
    expenses: number;
    newLoans: number;
    personalLog: number;
    openingBalances: number;
  };
  totalLent: number;
  errors: string[];
  warnings: string[];
}

export interface MigrationExecutionResult {
  success: boolean;
  report: MigrationDryRunReport;
  recoveryId?: string;
  revision?: number;
  reconciled: boolean;
  error?: string;
}

/**
 * Pure dry-run validator for legacy localStorage snapshots before migrating to IndexedDB.
 * Rejects future schema versions, duplicate IDs, invalid dates, non-finite amounts,
 * and refuses to treat a missing/corrupt store as empty unless `allowEmptyBootstrap` is true.
 */
export function dryRunMigrateFromLegacy(
  rawKeys: Record<string, unknown> | null | undefined,
  options: {
    sourceVersion?: number;
    allowEmptyBootstrap?: boolean;
    corruptKeys?: string[];
  } = {}
): MigrationDryRunReport {
  const sourceVersion =
    typeof options.sourceVersion === "number" ? options.sourceVersion : 2;
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts = {
    villages: 0,
    borrowers: 0,
    collections: 0,
    expenses: 0,
    newLoans: 0,
    personalLog: 0,
    openingBalances: 0,
  };
  let totalLent = 0;

  if (sourceVersion > CURRENT_REPO_SCHEMA_VERSION) {
    errors.push(
      `Unsupported future schema version (v${sourceVersion}). Update LineBook Pro before migrating.`
    );
    return {
      ok: false,
      sourceVersion,
      targetVersion: CURRENT_REPO_SCHEMA_VERSION,
      counts,
      totalLent,
      errors,
      warnings,
    };
  }

  if (options.corruptKeys && options.corruptKeys.length > 0) {
    errors.push(
      `Corrupt JSON detected in legacy store key(s): ${options.corruptKeys.join(", ")}. Refusing to overwrite with empty defaults.`
    );
  }

  if (!rawKeys || typeof rawKeys !== "object") {
    if (!options.allowEmptyBootstrap) {
      errors.push("Missing legacy store object. Confirm explicitly to initialize an empty book.");
    }
    return {
      ok: errors.length === 0,
      sourceVersion,
      targetVersion: CURRENT_REPO_SCHEMA_VERSION,
      counts,
      totalLent,
      errors,
      warnings,
    };
  }

  if (STORAGE_KEYS.PIN in rawKeys) {
    warnings.push("Legacy device PIN key excluded from repository migration.");
  }

  const core = rawKeys[STORAGE_KEYS.DATA] as any;
  if (!core) {
    if (!options.allowEmptyBootstrap) {
      errors.push(
        "Core ledger key (slg_data) is missing. Refusing to assume an empty book without confirmation."
      );
    }
  } else if (typeof core !== "object" || Array.isArray(core)) {
    errors.push("Core ledger key (slg_data) is malformed (expected object).");
  } else {
    const villages = Array.isArray(core.villages) ? core.villages : null;
    if (!villages) {
      errors.push("slg_data.villages must be an array.");
    } else {
      const seenVillages = new Set<string>();
      for (const v of villages) {
        if (!v || typeof v !== "object") {
          errors.push("Encountered non-object village entry.");
          continue;
        }
        const vid = String(v.id ?? "").trim();
        if (!vid) {
          errors.push("Village entry missing id.");
        } else if (seenVillages.has(vid)) {
          errors.push(`Duplicate village id: "${vid}".`);
        } else {
          seenVillages.add(vid);
        }
        if (v.day && !VALID_DAYS.has(String(v.day))) {
          warnings.push(`Village "${v.name || vid}" has unusual day value "${v.day}".`);
        }
      }
      counts.villages = villages.length;
    }

    const borrowersMap =
      core.borrowers && typeof core.borrowers === "object" && !Array.isArray(core.borrowers)
        ? (core.borrowers as Record<string, unknown>)
        : null;
    if (!borrowersMap) {
      errors.push("slg_data.borrowers must be an object map.");
    } else {
      const seenBorrowers = new Set<string>();
      for (const [vid, list] of Object.entries(borrowersMap)) {
        if (!Array.isArray(list)) {
          errors.push(`slg_data.borrowers["${vid}"] must be an array.`);
          continue;
        }
        for (const b of list as any[]) {
          if (!b || typeof b !== "object") {
            errors.push(`Non-object borrower record in village "${vid}".`);
            continue;
          }
          const bid = String(b.id ?? "").trim();
          if (!bid) {
            errors.push(`Borrower missing id in village "${vid}".`);
          } else if (seenBorrowers.has(bid)) {
            errors.push(`Duplicate borrower id: "${bid}".`);
          } else {
            seenBorrowers.add(bid);
          }
          const loanAmt = Number(b.loanAmt ?? 0);
          if (!Number.isFinite(loanAmt) || loanAmt < 0) {
            errors.push(`Invalid loanAmt for borrower "${bid || b.name}".`);
          } else {
            totalLent += loanAmt;
          }
          if (b.startDate && !isValidIsoDate(String(b.startDate))) {
            warnings.push(`Borrower "${bid || b.name}" has invalid startDate "${b.startDate}".`);
          }
          counts.borrowers++;
        }
      }
    }
  }

  // Collections
  const cols = rawKeys[STORAGE_KEYS.COLS];
  if (cols !== undefined) {
    if (!cols || typeof cols !== "object" || Array.isArray(cols)) {
      errors.push("slg_cols must be an object map.");
    } else {
      for (const [key, rec] of Object.entries(cols as Record<string, any>)) {
        if (!rec || typeof rec !== "object") {
          errors.push(`Collection record "${key}" is invalid.`);
          continue;
        }
        const collected = Number(rec.totalCollected ?? 0);
        if (!Number.isFinite(collected) || collected < 0) {
          errors.push(`Collection "${key}" has non-finite totalCollected.`);
        }
        if (rec.date && !isValidIsoDate(String(rec.date))) {
          warnings.push(`Collection "${key}" has invalid date "${rec.date}".`);
        }
        counts.collections++;
      }
    }
  }

  // Expenses
  const exp = rawKeys[STORAGE_KEYS.EXP];
  if (exp !== undefined) {
    if (!Array.isArray(exp)) {
      errors.push("slg_exp must be an array.");
    } else {
      const seenExp = new Set<string>();
      for (const item of exp as any[]) {
        if (!item || typeof item !== "object") {
          errors.push("Encountered non-object expense record.");
          continue;
        }
        const eid = String(item.id ?? "").trim();
        if (eid) {
          if (seenExp.has(eid)) {
            errors.push(`Duplicate expense id: "${eid}".`);
          } else {
            seenExp.add(eid);
          }
        }
        const amt = Number(item.amt ?? 0);
        if (!Number.isFinite(amt) || amt < 0) {
          errors.push(`Invalid expense amount for id "${eid}".`);
        }
        if (item.cat && !VALID_EXPENSE_CATS.has(String(item.cat))) {
          warnings.push(`Expense "${eid}" has non-standard category "${item.cat}".`);
        }
        if (item.date && !isValidIsoDate(String(item.date))) {
          warnings.push(`Expense "${eid}" has invalid date "${item.date}".`);
        }
        counts.expenses++;
      }
    }
  }

  if (Array.isArray(rawKeys[STORAGE_KEYS.NEW_LOANS])) {
    counts.newLoans = (rawKeys[STORAGE_KEYS.NEW_LOANS] as unknown[]).length;
  }
  if (Array.isArray(rawKeys[STORAGE_KEYS.PERSONAL])) {
    counts.personalLog = (rawKeys[STORAGE_KEYS.PERSONAL] as unknown[]).length;
  }
  const opening = rawKeys[STORAGE_KEYS.CASH_OPENING];
  if (opening && typeof opening === "object" && !Array.isArray(opening)) {
    counts.openingBalances = Object.keys(opening).length;
  }

  return {
    ok: errors.length === 0,
    sourceVersion,
    targetVersion: CURRENT_REPO_SCHEMA_VERSION,
    counts,
    totalLent: Math.round(totalLent * 100) / 100,
    errors,
    warnings,
  };
}

/**
 * Exponential backoff calculator for sync outbox retries (base 5s, capped at 30min).
 */
export function computeBackoffMs(attempts: number): number {
  const safeAttempts = Math.max(0, Math.floor(attempts));
  return Math.min(30 * 60 * 1000, 5_000 * Math.pow(2, safeAttempts));
}

export function createOutboxOp(params: {
  ns: RepoNamespace;
  action: string;
  keysAffected: string[];
  revision: number;
  nowIso?: string;
}): SyncOutboxItem {
  const nowIso = params.nowIso || new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 8);
  return {
    opId: `op_${Date.now()}_${suffix}`,
    namespace: namespaceKey(params.ns),
    action: params.action,
    keysAffected: [...params.keysAffected],
    status: "queued",
    attempts: 0,
    nextRetryAt: nowIso,
    revision: params.revision,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function transitionOutboxItem(
  item: SyncOutboxItem,
  nextStatus: SyncOutboxStatus,
  options: { error?: string; nowIso?: string } = {}
): SyncOutboxItem {
  const nowIso = options.nowIso || new Date().toISOString();
  const attempts =
    nextStatus === "syncing" ? item.attempts + 1 : item.attempts;
  const nextRetryAt =
    nextStatus === "queued"
      ? new Date(Date.parse(nowIso) + computeBackoffMs(attempts)).toISOString()
      : nextStatus === "confirmed"
      ? null
      : item.nextRetryAt;
  return {
    ...item,
    status: nextStatus,
    attempts,
    nextRetryAt,
    lastError: options.error,
    updatedAt: nowIso,
  };
}

export interface OutboxSummary {
  local: number;
  queued: number;
  syncing: number;
  confirmed: number;
  conflict: number;
  total: number;
  overallStatus: SyncOutboxStatus;
}

export function summarizeOutbox(items: SyncOutboxItem[]): OutboxSummary {
  const summary: OutboxSummary = {
    local: 0,
    queued: 0,
    syncing: 0,
    confirmed: 0,
    conflict: 0,
    total: items.length,
    overallStatus: "local",
  };
  for (const item of items) {
    summary[item.status] += 1;
  }
  if (summary.conflict > 0) summary.overallStatus = "conflict";
  else if (summary.syncing > 0) summary.overallStatus = "syncing";
  else if (summary.queued > 0) summary.overallStatus = "queued";
  else if (summary.confirmed > 0) summary.overallStatus = "confirmed";
  else summary.overallStatus = "local";
  return summary;
}

const EXCLUDED_SECRET_KEYS = new Set<string>([STORAGE_KEYS.PIN, "slg_bio_cred_id"]);

function computeCountsAndTotalLent(keys: Record<string, unknown>): {
  villages: number;
  borrowers: number;
  collections: number;
  expenses: number;
  totalLent: number;
} {
  const data = (keys[STORAGE_KEYS.DATA] as any) || {};
  const villages = Array.isArray(data.villages) ? data.villages : [];
  const allBorrowers =
    data.borrowers && typeof data.borrowers === "object"
      ? (Object.values(data.borrowers).flat() as any[])
      : [];
  const totalLent =
    Math.round(
      allBorrowers.reduce((sum, b) => sum + (Number(b?.loanAmt) || 0), 0) * 100
    ) / 100;
  const cols =
    keys[STORAGE_KEYS.COLS] && typeof keys[STORAGE_KEYS.COLS] === "object"
      ? Object.keys(keys[STORAGE_KEYS.COLS] as object).length
      : 0;
  const exp = Array.isArray(keys[STORAGE_KEYS.EXP])
    ? (keys[STORAGE_KEYS.EXP] as unknown[]).length
    : 0;
  return {
    villages: villages.length,
    borrowers: allBorrowers.length,
    collections: cols,
    expenses: exp,
    totalLent,
  };
}

/**
 * Transactional repository wrapping IndexedDB (browser) or InMemoryTransactionalBackend (tests/fallback).
 * Atomically persists ledger slices, audit trail, sync outbox, optimistic revision, recovery copy,
 * and temporary restore staging tables.
 */
export class TransactionalLedgerRepository {
  readonly backend: TransactionalKvBackend;

  constructor(backend: TransactionalKvBackend) {
    this.backend = backend;
  }

  private defaultMeta(ns: RepoNamespace, nowIso: string): RepoMetaRecord {
    return {
      namespace: namespaceKey(ns),
      schemaVersion: CURRENT_REPO_SCHEMA_VERSION,
      revision: 0,
      deviceId: ns.deviceId,
      businessId: ns.businessId,
      userId: ns.userId,
      migratedFromLegacyAt: null,
      lastConfirmedBackupAt: null,
      lastLocalDownloadAt: null,
      lastCloudAuthAt: null,
      lastRestoredAt: null,
      cloudOptOut: false,
      updatedAt: nowIso,
    };
  }

  async getMeta(ns: RepoNamespace): Promise<RepoMetaRecord> {
    const key = namespaceKey(ns);
    return this.backend.runTransaction(["meta"], "readonly", async (tx) => {
      const existing = await tx.get<RepoMetaRecord>("meta", key);
      return existing || this.defaultMeta(ns, new Date().toISOString());
    });
  }

  async updateMetaFlags(
    ns: RepoNamespace,
    patch: Partial<
      Pick<
        RepoMetaRecord,
        | "lastConfirmedBackupAt"
        | "lastLocalDownloadAt"
        | "lastCloudAuthAt"
        | "lastRestoredAt"
        | "cloudOptOut"
      >
    >
  ): Promise<RepoMetaRecord> {
    const key = namespaceKey(ns);
    return this.backend.runTransaction(["meta"], "readwrite", async (tx) => {
      const nowIso = new Date().toISOString();
      const prev =
        (await tx.get<RepoMetaRecord>("meta", key)) || this.defaultMeta(ns, nowIso);
      const next: RepoMetaRecord = { ...prev, ...patch, updatedAt: nowIso };
      await tx.put("meta", key, next);
      return next;
    });
  }

  async readAllLedgerKeys(ns: RepoNamespace): Promise<Record<string, unknown>> {
    const prefix = `${namespaceKey(ns)}::`;
    return this.backend.runTransaction(["ledger"], "readonly", async (tx) => {
      const entries = await tx.getAllEntries("ledger");
      const out: Record<string, unknown> = {};
      for (const [k, v] of entries) {
        if (k.startsWith(prefix)) {
          out[k.slice(prefix.length)] = v;
        }
      }
      return out;
    });
  }

  async readLedgerSlice<T>(
    ns: RepoNamespace,
    storeKey: string,
    fallback: T
  ): Promise<T> {
    const fullKey = scopeLedgerKey(ns, storeKey);
    return this.backend.runTransaction(["ledger"], "readonly", async (tx) => {
      const val = await tx.get<T>("ledger", fullKey);
      return val === undefined ? fallback : val;
    });
  }

  /**
   * Atomically commits one or more ledger slices + audit event + sync outbox item + revision bump.
   * Rejects stale tabs when `expectedRevision` mismatches stored revision.
   * Throws inside `beforeCommitHook` roll back EVERY store change atomically.
   */
  async commitLedgerMutation(params: {
    ns: RepoNamespace;
    writes: Record<string, unknown>;
    action: string;
    reason?: string;
    actorId?: string;
    expectedRevision?: number;
    beforeCommitHook?: () => void;
  }): Promise<{ revision: number; auditEvent: AuditEvent; outboxOp: SyncOutboxItem }> {
    const nsKey = namespaceKey(params.ns);
    const sanitizedEntries = Object.entries(params.writes).filter(
      ([k, v]) => !EXCLUDED_SECRET_KEYS.has(k) && v !== undefined
    );

    return this.backend.runTransaction(
      ["ledger", "audit_log", "sync_outbox", "meta"],
      "readwrite",
      async (tx) => {
        const nowIso = new Date().toISOString();
        const meta =
          (await tx.get<RepoMetaRecord>("meta", nsKey)) ||
          this.defaultMeta(params.ns, nowIso);

        if (meta.schemaVersion > CURRENT_REPO_SCHEMA_VERSION) {
          throw new UnsupportedSchemaVersionError(meta.schemaVersion);
        }

        if (
          typeof params.expectedRevision === "number" &&
          params.expectedRevision !== meta.revision
        ) {
          throw new StaleRevisionError(params.expectedRevision, meta.revision);
        }

        const nextRevision = meta.revision + 1;
        const refKeys: string[] = [];

        for (const [k, v] of sanitizedEntries) {
          await tx.put("ledger", scopeLedgerKey(params.ns, k), v);
          refKeys.push(k);
        }

        const auditEvent: AuditEvent = {
          auditId: `aud_${Date.now()}_${nextRevision}`,
          namespace: nsKey,
          actorId: params.actorId || params.ns.userId,
          deviceId: params.ns.deviceId,
          action: params.action,
          refKeys,
          reason: params.reason || params.action,
          revision: nextRevision,
          createdAt: nowIso,
        };
        await tx.put("audit_log", auditEvent.auditId, auditEvent);

        const outboxOp = createOutboxOp({
          ns: params.ns,
          action: params.action,
          keysAffected: refKeys,
          revision: nextRevision,
          nowIso,
        });
        await tx.put("sync_outbox", outboxOp.opId, outboxOp);

        const nextMeta: RepoMetaRecord = {
          ...meta,
          revision: nextRevision,
          updatedAt: nowIso,
        };
        await tx.put("meta", nsKey, nextMeta);

        if (params.beforeCommitHook) {
          params.beforeCommitHook();
        }

        return { revision: nextRevision, auditEvent, outboxOp };
      }
    );
  }

  /**
   * Dry-run -> Recovery Snapshot -> Atomic Write -> Read-back Reconciliation migration.
   * Never wipes legacy data; retains untouched recovery copy inside `recovery` store.
   */
  async executeMigrationWithRecovery(params: {
    ns: RepoNamespace;
    rawKeys: Record<string, unknown> | null | undefined;
    sourceVersion?: number;
    allowEmptyBootstrap?: boolean;
    corruptKeys?: string[];
  }): Promise<MigrationExecutionResult> {
    const report = dryRunMigrateFromLegacy(params.rawKeys, {
      sourceVersion: params.sourceVersion,
      allowEmptyBootstrap: params.allowEmptyBootstrap,
      corruptKeys: params.corruptKeys,
    });

    if (!report.ok) {
      return {
        success: false,
        report,
        reconciled: false,
        error: report.errors.join(" "),
      };
    }

    const nsKey = namespaceKey(params.ns);
    const nowIso = new Date().toISOString();
    const recoveryId = `rec_mig_${Date.now()}`;
    const cleanSourceKeys: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(params.rawKeys || {})) {
      if (!EXCLUDED_SECRET_KEYS.has(k) && v !== undefined) {
        cleanSourceKeys[k] = v;
      }
    }

    let nextRevision = 0;
    await this.backend.runTransaction(
      ["ledger", "recovery", "audit_log", "meta"],
      "readwrite",
      async (tx) => {
        const meta =
          (await tx.get<RepoMetaRecord>("meta", nsKey)) ||
          this.defaultMeta(params.ns, nowIso);
        nextRevision = meta.revision + 1;

        const recovery: RecoverySnapshotRecord = {
          recoveryId,
          namespace: nsKey,
          reason: "pre_migration",
          schemaVersion: report.sourceVersion,
          revision: meta.revision,
          createdAt: nowIso,
          keys: cleanSourceKeys,
        };
        await tx.put("recovery", recoveryId, recovery);

        for (const [k, v] of Object.entries(cleanSourceKeys)) {
          await tx.put("ledger", scopeLedgerKey(params.ns, k), v);
        }

        const audit: AuditEvent = {
          auditId: `aud_mig_${Date.now()}`,
          namespace: nsKey,
          actorId: params.ns.userId,
          deviceId: params.ns.deviceId,
          action: "migrate_from_legacy",
          refKeys: Object.keys(cleanSourceKeys),
          reason: `Migrated from v${report.sourceVersion} to v${CURRENT_REPO_SCHEMA_VERSION}`,
          revision: nextRevision,
          createdAt: nowIso,
        };
        await tx.put("audit_log", audit.auditId, audit);

        await tx.put("meta", nsKey, {
          ...meta,
          schemaVersion: CURRENT_REPO_SCHEMA_VERSION,
          revision: nextRevision,
          migratedFromLegacyAt: nowIso,
          updatedAt: nowIso,
        });
      }
    );

    // Read-back reconciliation
    const readBack = await this.readAllLedgerKeys(params.ns);
    const actual = computeCountsAndTotalLent(readBack);
    const reconciled =
      actual.villages === report.counts.villages &&
      actual.borrowers === report.counts.borrowers &&
      actual.collections === report.counts.collections &&
      actual.expenses === report.counts.expenses &&
      Math.abs(actual.totalLent - report.totalLent) < 0.01;

    if (!reconciled) {
      return {
        success: false,
        report,
        recoveryId,
        revision: nextRevision,
        reconciled: false,
        error: "Post-migration read-back reconciliation mismatch. Recovery snapshot preserved.",
      };
    }

    return {
      success: true,
      report,
      recoveryId,
      revision: nextRevision,
      reconciled: true,
    };
  }

  /**
   * Stage incoming backup payload into temporary `restore_staging` tables and verify integrity.
   * Does NOT mutate the live ledger until `commitStagedRestore` runs.
   */
  async stageAndVerifyRestore(params: {
    ns: RepoNamespace;
    payload: BackupPayload;
    injectFailure?: boolean;
  }): Promise<{
    stagingId: string;
    counts: ReturnType<typeof computeCountsAndTotalLent>;
    report: MigrationDryRunReport;
  }> {
    if (
      typeof params.payload?.version === "number" &&
      params.payload.version > CURRENT_REPO_SCHEMA_VERSION
    ) {
      throw new UnsupportedSchemaVersionError(params.payload.version);
    }
    const report = dryRunMigrateFromLegacy(params.payload?.keys, {
      sourceVersion: params.payload?.version || CURRENT_REPO_SCHEMA_VERSION,
    });
    if (!report.ok) {
      throw new Error(`Incoming backup failed validation: ${report.errors.join(" ")}`);
    }

    const stagingId = `stg_${Date.now()}`;
    const cleanKeys: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(params.payload.keys || {})) {
      if (!EXCLUDED_SECRET_KEYS.has(k) && v !== undefined) {
        cleanKeys[k] = v;
      }
    }

    await this.backend.runTransaction(["restore_staging"], "readwrite", async (tx) => {
      await tx.clearStore("restore_staging");
      for (const [k, v] of Object.entries(cleanKeys)) {
        await tx.put("restore_staging", `${stagingId}::${k}`, v);
      }
      if (params.injectFailure) {
        throw new Error("Simulated staging restore interruption.");
      }
      await tx.put("restore_staging", `${stagingId}::__meta`, {
        stagingId,
        namespace: namespaceKey(params.ns),
        verifiedAt: new Date().toISOString(),
        keyCount: Object.keys(cleanKeys).length,
      });
    });

    return {
      stagingId,
      counts: computeCountsAndTotalLent(cleanKeys),
      report,
    };
  }

  async abortStagedRestore(): Promise<void> {
    await this.backend.runTransaction(["restore_staging"], "readwrite", async (tx) => {
      await tx.clearStore("restore_staging");
    });
  }

  /**
   * Atomically preserves the current live ledger into `recovery`, swaps verified staging
   * tables into `ledger`, updates `meta.lastRestoredAt`, logs an audit event, and clears staging.
   */
  async commitStagedRestore(params: {
    ns: RepoNamespace;
    stagingId: string;
    reason?: string;
  }): Promise<{ recoveryId: string; revision: number }> {
    const nsKey = namespaceKey(params.ns);
    const livePrefix = `${nsKey}::`;
    const stgPrefix = `${params.stagingId}::`;

    return this.backend.runTransaction(
      ["restore_staging", "ledger", "recovery", "audit_log", "meta"],
      "readwrite",
      async (tx) => {
        const nowIso = new Date().toISOString();
        const stgEntries = await tx.getAllEntries("restore_staging");
        const stgMeta = await tx.get<{ stagingId: string }>(
          "restore_staging",
          `${stgPrefix}__meta`
        );
        if (!stgMeta) {
          throw new Error("No verified staged restore found to commit.");
        }

        const liveEntries = await tx.getAllEntries("ledger");
        const backupCurrent: Record<string, unknown> = {};
        for (const [k, v] of liveEntries) {
          if (k.startsWith(livePrefix)) {
            backupCurrent[k.slice(livePrefix.length)] = v;
          }
        }

        const meta =
          (await tx.get<RepoMetaRecord>("meta", nsKey)) ||
          this.defaultMeta(params.ns, nowIso);
        const recoveryId = `rec_pre_restore_${Date.now()}`;
        await tx.put("recovery", recoveryId, {
          recoveryId,
          namespace: nsKey,
          reason: "pre_restore",
          schemaVersion: meta.schemaVersion,
          revision: meta.revision,
          createdAt: nowIso,
          keys: backupCurrent,
        } satisfies RecoverySnapshotRecord);

        // Delete existing keys for this namespace before writing incoming keys
        for (const [k] of liveEntries) {
          if (k.startsWith(livePrefix)) {
            await tx.delete("ledger", k);
          }
        }

        const restoredKeys: string[] = [];
        for (const [k, v] of stgEntries) {
          if (!k.startsWith(stgPrefix) || k === `${stgPrefix}__meta`) continue;
          const shortKey = k.slice(stgPrefix.length);
          if (EXCLUDED_SECRET_KEYS.has(shortKey)) continue;
          await tx.put("ledger", `${livePrefix}${shortKey}`, v);
          restoredKeys.push(shortKey);
        }

        const nextRevision = meta.revision + 1;
        await tx.put("audit_log", `aud_restore_${Date.now()}`, {
          auditId: `aud_restore_${Date.now()}`,
          namespace: nsKey,
          actorId: params.ns.userId,
          deviceId: params.ns.deviceId,
          action: "commit_staged_restore",
          refKeys: restoredKeys,
          reason: params.reason || `Restored from staging ${params.stagingId}`,
          revision: nextRevision,
          createdAt: nowIso,
        } satisfies AuditEvent);

        await tx.put("meta", nsKey, {
          ...meta,
          revision: nextRevision,
          lastRestoredAt: nowIso,
          updatedAt: nowIso,
        });

        await tx.clearStore("restore_staging");

        return { recoveryId, revision: nextRevision };
      }
    );
  }

  async rollbackFromRecovery(
    ns: RepoNamespace,
    recoveryId: string
  ): Promise<{ revision: number; keysRestored: number }> {
    const nsKey = namespaceKey(ns);
    const livePrefix = `${nsKey}::`;
    return this.backend.runTransaction(
      ["recovery", "ledger", "audit_log", "meta"],
      "readwrite",
      async (tx) => {
        const rec = await tx.get<RecoverySnapshotRecord>("recovery", recoveryId);
        if (!rec) {
          throw new Error(`Recovery snapshot "${recoveryId}" not found.`);
        }
        const liveEntries = await tx.getAllEntries("ledger");
        for (const [k] of liveEntries) {
          if (k.startsWith(livePrefix)) await tx.delete("ledger", k);
        }
        const keys = Object.entries(rec.keys || {});
        for (const [k, v] of keys) {
          if (!EXCLUDED_SECRET_KEYS.has(k)) {
            await tx.put("ledger", `${livePrefix}${k}`, v);
          }
        }
        const nowIso = new Date().toISOString();
        const meta =
          (await tx.get<RepoMetaRecord>("meta", nsKey)) ||
          this.defaultMeta(ns, nowIso);
        const nextRevision = meta.revision + 1;
        await tx.put("meta", nsKey, {
          ...meta,
          revision: nextRevision,
          updatedAt: nowIso,
        });
        await tx.put("audit_log", `aud_rollback_${Date.now()}`, {
          auditId: `aud_rollback_${Date.now()}`,
          namespace: nsKey,
          actorId: ns.userId,
          deviceId: ns.deviceId,
          action: "rollback_from_recovery",
          refKeys: keys.map(([k]) => k),
          reason: `Rolled back to recovery ${recoveryId}`,
          revision: nextRevision,
          createdAt: nowIso,
        } satisfies AuditEvent);
        return { revision: nextRevision, keysRestored: keys.length };
      }
    );
  }

  // Separate protected draft storage (never mixed with committed ledger totals)
  async saveDraft(scope: DraftScope, payload: unknown): Promise<DraftRecord> {
    const draftKey = scopeDraftKey(scope);
    const record: DraftRecord = {
      draftKey,
      scope: deepClone(scope),
      payload: deepClone(payload),
      updatedAt: new Date().toISOString(),
    };
    await this.backend.runTransaction(["drafts"], "readwrite", async (tx) => {
      await tx.put("drafts", draftKey, record);
    });
    return record;
  }

  async getDraft(scope: DraftScope): Promise<DraftRecord | undefined> {
    const draftKey = scopeDraftKey(scope);
    return this.backend.runTransaction(["drafts"], "readonly", async (tx) => {
      return tx.get<DraftRecord>("drafts", draftKey);
    });
  }

  async clearDraft(scope: DraftScope): Promise<void> {
    const draftKey = scopeDraftKey(scope);
    await this.backend.runTransaction(["drafts"], "readwrite", async (tx) => {
      await tx.delete("drafts", draftKey);
    });
  }

  async getOutboxItems(ns: RepoNamespace): Promise<SyncOutboxItem[]> {
    const nsKey = namespaceKey(ns);
    return this.backend.runTransaction(["sync_outbox"], "readonly", async (tx) => {
      const entries = await tx.getAllEntries<SyncOutboxItem>("sync_outbox");
      return entries
        .map(([, v]) => v)
        .filter((item) => item.namespace === nsKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }

  async updateOutboxStatus(
    opId: string,
    nextStatus: SyncOutboxStatus,
    error?: string
  ): Promise<SyncOutboxItem | undefined> {
    return this.backend.runTransaction(["sync_outbox"], "readwrite", async (tx) => {
      const existing = await tx.get<SyncOutboxItem>("sync_outbox", opId);
      if (!existing) return undefined;
      const updated = transitionOutboxItem(existing, nextStatus, { error });
      await tx.put("sync_outbox", opId, updated);
      return updated;
    });
  }

  async getAuditLog(ns: RepoNamespace, limitCount = 50): Promise<AuditEvent[]> {
    const nsKey = namespaceKey(ns);
    return this.backend.runTransaction(["audit_log"], "readonly", async (tx) => {
      const entries = await tx.getAllEntries<AuditEvent>("audit_log");
      return entries
        .map(([, v]) => v)
        .filter((e) => e.namespace === nsKey)
        .sort((a, b) => b.revision - a.revision)
        .slice(0, limitCount);
    });
  }

  async getRecoverySnapshots(ns: RepoNamespace): Promise<RecoverySnapshotRecord[]> {
    const nsKey = namespaceKey(ns);
    return this.backend.runTransaction(["recovery"], "readonly", async (tx) => {
      const entries = await tx.getAllEntries<RecoverySnapshotRecord>("recovery");
      return entries
        .map(([, v]) => v)
        .filter((r) => r.namespace === nsKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }
}

let browserRepoSingleton: TransactionalLedgerRepository | null = null;

/**
 * Lazily returns the app's browser IndexedDB repository (falls back safely to in-memory
 * when IndexedDB is unavailable, e.g., restricted private contexts or Node SSR).
 */
export function getBrowserLedgerRepository(): TransactionalLedgerRepository {
  if (browserRepoSingleton) return browserRepoSingleton;
  const canUseIdb = typeof window !== "undefined" && typeof indexedDB !== "undefined";
  browserRepoSingleton = new TransactionalLedgerRepository(
    canUseIdb ? new IndexedDbBackend() : new InMemoryTransactionalBackend()
  );
  return browserRepoSingleton;
}
