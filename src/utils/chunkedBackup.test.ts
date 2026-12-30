import test from "node:test";
import assert from "node:assert/strict";
import {
  BackupChunkRecord,
  ChunkedBackupManifest,
  ChunkedBackupStorageAdapter,
  buildChunkedBackup,
  compareCurrentVsIncomingBackup,
  selectSnapshotsToPrune,
  uploadChunkedBackupWithAdapter,
  verifyAndReassembleChunkedBackup,
} from "./chunkedBackup.ts";
import { STORAGE_KEYS, BackupPayload } from "./storage.ts";

function createInMemoryChunkAdapter(options: { failOnChunkIndex?: number } = {}) {
  const manifests = new Map<string, ChunkedBackupManifest>();
  const chunks = new Map<string, Map<string, BackupChunkRecord>>();
  let writeCount = 0;

  const adapter: ChunkedBackupStorageAdapter = {
    writeManifest: async (m) => {
      manifests.set(m.backupId, structuredClone(m));
    },
    writeChunk: async (backupId, chunk) => {
      writeCount += 1;
      if (
        options.failOnChunkIndex !== undefined &&
        chunk.chunkIndex === options.failOnChunkIndex
      ) {
        throw new Error(`Simulated network drop at chunk ${chunk.chunkIndex}`);
      }
      if (!chunks.has(backupId)) chunks.set(backupId, new Map());
      chunks.get(backupId)!.set(chunk.chunkId, structuredClone(chunk));
    },
    readManifest: async (backupId) => {
      const m = manifests.get(backupId);
      return m ? structuredClone(m) : null;
    },
    readChunks: async (backupId) => {
      const map = chunks.get(backupId);
      if (!map) return [];
      return Array.from(map.values()).map((c) => structuredClone(c));
    },
  };

  return { adapter, manifests, chunks, getWriteCount: () => writeCount };
}

test("ChunkedBackup: strictly strips PIN & credentials from chunks and manifests", async () => {
  const payload: BackupPayload = {
    app: "LineBookPro",
    version: 3,
    exportedAt: "2026-12-29T10:00:00.000Z",
    keys: {
      [STORAGE_KEYS.DATA]: {
        villages: [{ id: "v1", name: "Anaparthi", day: "Monday" }],
        borrowers: { v1: [{ id: "b1", name: "సుబ్బారావు", loanAmt: 10000 }] },
      },
      [STORAGE_KEYS.PIN]: "4321",
      slg_bio_cred_id: "secret-credential-id",
      [STORAGE_KEYS.LANG]: "te",
    },
  };

  const bundle = await buildChunkedBackup({
    payload,
    ownerId: "uid_1",
    businessName: "Godavari Line",
    deviceId: "LBP-TEST-0001",
  });

  const serialized = JSON.stringify(bundle);
  assert.ok(!serialized.includes("slg_pin"));
  assert.ok(!serialized.includes("4321"));
  assert.ok(!serialized.includes("slg_bio_cred_id"));
  assert.ok(!serialized.includes("secret-credential-id"));

  const verified = await verifyAndReassembleChunkedBackup(bundle.manifest, bundle.chunks);
  assert.equal((verified.payload.keys[STORAGE_KEYS.DATA] as any).borrowers.v1[0].name, "సుబ్బారావు");
  assert.equal(verified.payload.keys[STORAGE_KEYS.LANG], "te");
});

test("ChunkedBackup: interrupted upload leaves manifest failed & never publishes partial backup", async () => {
  const payload: BackupPayload = {
    app: "LineBookPro",
    version: 3,
    exportedAt: "2026-12-29T10:00:00.000Z",
    keys: {
      [STORAGE_KEYS.DATA]: {
        villages: Array.from({ length: 10 }, (_, i) => ({ id: `v${i}`, name: `V${i}`, day: "Monday" })),
        borrowers: {},
      },
      [STORAGE_KEYS.EXP]: Array.from({ length: 100 }, (_, i) => ({
        id: i + 1,
        desc: `Expense item number ${i} ${"x".repeat(40)}`,
        amt: 50,
        cat: "fuel",
        date: "2026-12-29",
      })),
    },
  };

  const bundle = await buildChunkedBackup({
    payload,
    ownerId: "uid_1",
    businessName: "Test",
    deviceId: "LBP-TEST-0001",
    maxChunkBytes: 2000,
  });
  assert.ok(bundle.chunks.length >= 3, "Expected multiple chunks for fault injection");

  const mem = createInMemoryChunkAdapter({ failOnChunkIndex: 1 });
  await assert.rejects(
    () => uploadChunkedBackupWithAdapter(bundle, mem.adapter),
    /Simulated network drop at chunk 1/
  );

  const storedManifest = await mem.adapter.readManifest(bundle.manifest.backupId);
  assert.equal(storedManifest?.status, "failed");

  const storedChunks = await mem.adapter.readChunks(bundle.manifest.backupId);
  await assert.rejects(
    () => verifyAndReassembleChunkedBackup(storedManifest!, storedChunks),
    /incomplete/i
  );
});

test("ChunkedBackup: tampered chunk checksum and missing chunk are rejected on restore", async () => {
  const payload: BackupPayload = {
    app: "LineBookPro",
    version: 3,
    exportedAt: "2026-12-29T10:00:00.000Z",
    keys: {
      [STORAGE_KEYS.DATA]: {
        villages: [{ id: "v1", name: "Polamuru", day: "Monday" }],
        borrowers: { v1: [{ id: "b1", name: "Lakshmi", loanAmt: 10000 }] },
      },
      [STORAGE_KEYS.EXP]: [{ id: 1, desc: "Fuel", amt: 200, cat: "fuel", date: "2026-12-29" }],
    },
  };
  const bundle = await buildChunkedBackup({
    payload,
    ownerId: "uid_1",
    businessName: "Test",
    deviceId: "LBP-TEST-0001",
  });

  // Tamper with borrower amount inside chunk
  const tamperedChunks = structuredClone(bundle.chunks);
  const bChunk = tamperedChunks.find((c) => c.section === "borrowers_map")!;
  ((bChunk.entries!.v1 as any[])[0]).loanAmt = 999999;

  await assert.rejects(
    () => verifyAndReassembleChunkedBackup(bundle.manifest, tamperedChunks),
    /Checksum mismatch/i
  );

  // Drop one chunk
  await assert.rejects(
    () => verifyAndReassembleChunkedBackup(bundle.manifest, bundle.chunks.slice(1)),
    /Missing backup chunks/i
  );
});

test("ChunkedBackup: comparison preview deltas & retention pruning policy", () => {
  const preview = compareCurrentVsIncomingBackup(
    {
      keys: {
        [STORAGE_KEYS.DATA]: {
          villages: [{ id: "v1" }],
          borrowers: { v1: [{ loanAmt: 10000 }] },
        },
        [STORAGE_KEYS.EXP]: [],
      },
    },
    {
      villagesCount: 3,
      borrowersCount: 5,
      collectionsCount: 4,
      expensesCount: 10,
      newLoansCount: 2,
      personalCount: 1,
      totalLent: 50000,
    }
  );
  assert.equal(preview.deltas.villages, 2);
  assert.equal(preview.deltas.borrowers, 4);
  assert.equal(preview.deltas.totalLent, 40000);

  const mk = (id: string, day: number, auto: boolean): ChunkedBackupManifest => ({
    backupId: id,
    ownerId: "u1",
    businessName: "B",
    deviceId: "D",
    exportedAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
    schemaVersion: 3,
    status: "complete",
    auto,
    chunkCount: 1,
    chunkIds: ["chk_0000"],
    totalBytes: 100,
    totalLent: 0,
    counts: {
      villagesCount: 0,
      borrowersCount: 0,
      collectionsCount: 0,
      expensesCount: 0,
      newLoansCount: 0,
      personalCount: 0,
    },
    rootChecksumSha256: "a".repeat(64),
  });

  const prune = selectSnapshotsToPrune(
    [
      mk("m1", 1, false),
      mk("m2", 2, false),
      mk("m3", 3, false),
      mk("a1", 1, true),
      mk("a2", 2, true),
      mk("a3", 3, true),
    ],
    { keepManual: 2, keepAuto: 1 }
  );
  assert.deepEqual(prune.sort(), ["a1", "a2", "m1"]);
});

test("CAPACITY GATE: 501 villages and 5,001 expenses lossless round trip via chunked backup codec", async () => {
  const villages = Array.from({ length: 501 }, (_, i) => ({
    id: `v_${i}`,
    name: `గ్రామం_${i}`,
    day: i % 2 === 0 ? "Monday" : "Tuesday",
  }));
  const borrowers: Record<string, any[]> = {};
  for (let i = 0; i < 501; i++) {
    borrowers[`v_${i}`] = [
      {
        id: `b_${i}`,
        name: `ఖాతాదారు_${i}`,
        phone: "9876543210",
        loanAmt: 10000 + (i % 5) * 1000,
        durationWeeks: 12,
        weeklyDue: 1000,
        totalReturn: 12000,
        weeksPaid: i % 12,
        startDate: "2026-10-01",
        history: [],
      },
    ];
  }
  const expenses = Array.from({ length: 5001 }, (_, i) => ({
    id: i + 1,
    desc: `Line fuel & tea #${i}`,
    amt: 120 + (i % 30),
    cat: i % 2 === 0 ? "fuel" : "food",
    date: "2026-12-29",
  }));

  const payload: BackupPayload = {
    app: "LineBookPro",
    version: 3,
    exportedAt: "2026-12-29T10:00:00.000Z",
    keys: {
      [STORAGE_KEYS.DATA]: { villages, borrowers },
      [STORAGE_KEYS.EXP]: expenses,
      [STORAGE_KEYS.COLS]: {},
      [STORAGE_KEYS.NEW_LOANS]: [],
      [STORAGE_KEYS.PERSONAL]: [],
      [STORAGE_KEYS.CASH_OPENING]: { "2026-12-29": 25000 },
      [STORAGE_KEYS.LANG]: "te",
    },
  };

  const bundle = await buildChunkedBackup({
    payload,
    ownerId: "uid_cap",
    businessName: "Godavari Capacity Test",
    deviceId: "LBP-CAPA-0001",
  });

  // Every chunk must stay comfortably below Firestore's 1 MiB ceiling
  for (const chunk of bundle.chunks) {
    assert.ok(chunk.byteLength <= 250_000, `Chunk ${chunk.chunkId} too large: ${chunk.byteLength}`);
  }

  const mem = createInMemoryChunkAdapter();
  const completedManifest = await uploadChunkedBackupWithAdapter(bundle, mem.adapter);
  assert.equal(completedManifest.status, "complete");

  const storedChunks = await mem.adapter.readChunks(completedManifest.backupId);
  const restored = await verifyAndReassembleChunkedBackup(completedManifest, storedChunks);

  // Exact lossless deep equality check across all 501 villages, 501 borrowers, 5,001 expenses!
  assert.deepEqual(restored.payload.keys[STORAGE_KEYS.DATA], payload.keys[STORAGE_KEYS.DATA]);
  assert.deepEqual(restored.payload.keys[STORAGE_KEYS.EXP], payload.keys[STORAGE_KEYS.EXP]);
  assert.deepEqual(restored.payload.keys[STORAGE_KEYS.CASH_OPENING], payload.keys[STORAGE_KEYS.CASH_OPENING]);
  assert.equal(restored.payload.keys[STORAGE_KEYS.LANG], "te");

  console.log(
    `[CAPACITY_CHUNKED] 501 villages + 5,001 expenses => ${completedManifest.chunkCount} chunks, ${completedManifest.totalBytes} bytes, verified restore in ${restored.elapsedMs}ms`
  );
});
