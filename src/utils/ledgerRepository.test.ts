import test from "node:test";
import assert from "node:assert/strict";
import {
  CURRENT_REPO_SCHEMA_VERSION,
  InMemoryTransactionalBackend,
  StaleRevisionError,
  TransactionalLedgerRepository,
  computeBackoffMs,
  dryRunMigrateFromLegacy,
  scopeDraftKey,
  summarizeOutbox,
  transitionOutboxItem,
} from "./ledgerRepository.ts";
import { STORAGE_KEYS } from "./storage.ts";

const NS = {
  businessId: "biz_godavari",
  userId: "uid_owner_1",
  deviceId: "LBP-TEST-0001",
};

test("TransactionalLedgerRepository: atomic commit writes ledger, audit log, outbox, and bumps revision", async () => {
  const repo = new TransactionalLedgerRepository(new InMemoryTransactionalBackend());
  const res = await repo.commitLedgerMutation({
    ns: NS,
    writes: {
      [STORAGE_KEYS.DATA]: {
        villages: [{ id: "v1", name: "Polamuru", day: "Monday" }],
        borrowers: { v1: [{ id: "b1", name: "రామారావు", loanAmt: 10000 }] },
      },
      [STORAGE_KEYS.PIN]: "9999", // must be stripped!
    },
    action: "save_collection",
    reason: "Monday line entry",
  });

  assert.equal(res.revision, 1);
  assert.equal(res.outboxOp.status, "queued");
  assert.equal(res.auditEvent.revision, 1);

  const all = await repo.readAllLedgerKeys(NS);
  assert.equal(STORAGE_KEYS.PIN in all, false, "Device PIN must never enter ledger store");
  assert.equal((all[STORAGE_KEYS.DATA] as any).villages[0].name, "Polamuru");

  const meta = await repo.getMeta(NS);
  assert.equal(meta.revision, 1);
  assert.equal((await repo.getAuditLog(NS)).length, 1);
  assert.equal((await repo.getOutboxItems(NS)).length, 1);
});

test("TransactionalLedgerRepository: mid-commit error rolls back ALL stores atomically", async () => {
  const repo = new TransactionalLedgerRepository(new InMemoryTransactionalBackend());
  await repo.commitLedgerMutation({
    ns: NS,
    writes: {
      [STORAGE_KEYS.DATA]: {
        villages: [{ id: "v1", name: "Initial", day: "Monday" }],
        borrowers: { v1: [] },
      },
    },
    action: "seed",
  });

  await assert.rejects(
    () =>
      repo.commitLedgerMutation({
        ns: NS,
        writes: {
          [STORAGE_KEYS.DATA]: {
            villages: [{ id: "v1", name: "SHOULD_ROLL_BACK", day: "Monday" }],
            borrowers: { v1: [] },
          },
          [STORAGE_KEYS.EXP]: [{ id: 1, desc: "Ghost", amt: 500, cat: "fuel", date: "2026-12-29" }],
        },
        action: "failing_commit",
        beforeCommitHook: () => {
          throw new Error("Simulated disk write interruption");
        },
      }),
    /Simulated disk write interruption/
  );

  const after = await repo.readAllLedgerKeys(NS);
  assert.equal((after[STORAGE_KEYS.DATA] as any).villages[0].name, "Initial");
  assert.equal(after[STORAGE_KEYS.EXP], undefined);
  assert.equal((await repo.getMeta(NS)).revision, 1);
  assert.equal((await repo.getAuditLog(NS)).length, 1);
  assert.equal((await repo.getOutboxItems(NS)).length, 1);
});

test("TransactionalLedgerRepository: optimistic revision check blocks stale tab overwrites", async () => {
  const repo = new TransactionalLedgerRepository(new InMemoryTransactionalBackend());
  await repo.commitLedgerMutation({
    ns: NS,
    writes: { [STORAGE_KEYS.EXP]: [] },
    action: "init",
  });
  await repo.commitLedgerMutation({
    ns: NS,
    writes: { [STORAGE_KEYS.EXP]: [{ id: 1, desc: "Tab A", amt: 100, cat: "food", date: "2026-12-29" }] },
    action: "tab_a_save",
    expectedRevision: 1,
  });

  await assert.rejects(
    () =>
      repo.commitLedgerMutation({
        ns: NS,
        writes: { [STORAGE_KEYS.EXP]: [] },
        action: "stale_tab_b_save",
        expectedRevision: 1,
      }),
    (err: unknown) => err instanceof StaleRevisionError && err.actualRevision === 2
  );
});

test("Migration dry-run: rejects future versions, corrupt stores, missing keys, and duplicate IDs", () => {
  const future = dryRunMigrateFromLegacy({}, { sourceVersion: CURRENT_REPO_SCHEMA_VERSION + 5 });
  assert.equal(future.ok, false);
  assert.match(future.errors[0], /future schema version/i);

  const corrupt = dryRunMigrateFromLegacy({}, { corruptKeys: ["slg_data"] });
  assert.equal(corrupt.ok, false);
  assert.match(corrupt.errors[0], /Corrupt JSON/i);

  const missing = dryRunMigrateFromLegacy({});
  assert.equal(missing.ok, false);
  assert.match(missing.errors[0], /missing/i);

  const dup = dryRunMigrateFromLegacy({
    [STORAGE_KEYS.DATA]: {
      villages: [
        { id: "v1", name: "A", day: "Monday" },
        { id: "v1", name: "B", day: "Tuesday" },
      ],
      borrowers: { v1: [] },
    },
  });
  assert.equal(dup.ok, false);
  assert.match(dup.errors[0], /Duplicate village id/i);
});

test("Staging restore: interrupted staging leaves live ledger untouched; commit saves recovery & rolls back cleanly", async () => {
  const repo = new TransactionalLedgerRepository(new InMemoryTransactionalBackend());
  await repo.executeMigrationWithRecovery({
    ns: NS,
    rawKeys: {
      [STORAGE_KEYS.DATA]: {
        villages: [{ id: "live_v1", name: "Live Village", day: "Monday" }],
        borrowers: { live_v1: [{ id: "live_b1", name: "Live Borrower", loanAmt: 5000 }] },
      },
      [STORAGE_KEYS.EXP]: [],
    },
  });

  const incomingPayload = {
    app: "LineBookPro",
    version: 3,
    exportedAt: "2026-12-29T00:00:00.000Z",
    keys: {
      [STORAGE_KEYS.DATA]: {
        villages: [{ id: "new_v1", name: "Incoming Village", day: "Tuesday" }],
        borrowers: { new_v1: [{ id: "new_b1", name: "Incoming Borrower", loanAmt: 12000 }] },
      },
      [STORAGE_KEYS.EXP]: [],
    },
  };

  // Simulated failure mid-staging must leave live book intact
  await assert.rejects(
    () =>
      repo.stageAndVerifyRestore({
        ns: NS,
        payload: incomingPayload,
        injectFailure: true,
      }),
    /Simulated staging restore interruption/
  );
  const stillLive = await repo.readLedgerSlice<any>(NS, STORAGE_KEYS.DATA, null);
  assert.equal(stillLive.villages[0].name, "Live Village");

  // Clean staged restore commits atomically and preserves pre_restore recovery snapshot
  const staged = await repo.stageAndVerifyRestore({ ns: NS, payload: incomingPayload });
  const committed = await repo.commitStagedRestore({ ns: NS, stagingId: staged.stagingId });
  const afterSwap = await repo.readLedgerSlice<any>(NS, STORAGE_KEYS.DATA, null);
  assert.equal(afterSwap.villages[0].name, "Incoming Village");

  // Roll back to pre_restore recovery snapshot
  await repo.rollbackFromRecovery(NS, committed.recoveryId);
  const afterRollback = await repo.readLedgerSlice<any>(NS, STORAGE_KEYS.DATA, null);
  assert.equal(afterRollback.villages[0].name, "Live Village");
});

test("Draft isolation & Sync outbox backoff state machine", async () => {
  const repo = new TransactionalLedgerRepository(new InMemoryTransactionalBackend());
  const scopeA = {
    businessId: "biz1",
    operatorId: "op_ram",
    sheetDate: "2026-12-29",
    loanCycle: "weekly_12",
  };
  const scopeB = { ...scopeA, operatorId: "op_lakshmi" };
  assert.notEqual(scopeDraftKey(scopeA), scopeDraftKey(scopeB));

  await repo.saveDraft(scopeA, { pendingAmt: 1000 });
  assert.deepEqual((await repo.getDraft(scopeA))?.payload, { pendingAmt: 1000 });
  assert.equal(await repo.getDraft(scopeB), undefined);

  const live = await repo.readAllLedgerKeys(NS);
  assert.deepEqual(live, {}); // drafts never pollute committed ledger

  // Outbox state machine + exponential backoff
  const { outboxOp } = await repo.commitLedgerMutation({
    ns: NS,
    writes: { [STORAGE_KEYS.EXP]: [] },
    action: "test_op",
  });
  const syncing = transitionOutboxItem(outboxOp, "syncing", {
    nowIso: "2026-12-29T10:00:00.000Z",
  });
  assert.equal(syncing.attempts, 1);
  assert.equal(computeBackoffMs(0), 5_000);
  assert.equal(computeBackoffMs(1), 10_000);
  assert.equal(computeBackoffMs(20), 30 * 60 * 1000);

  const conflict = transitionOutboxItem(syncing, "conflict", {
    error: "Remote revision mismatch",
  });
  assert.equal(summarizeOutbox([conflict]).overallStatus, "conflict");
});

test("CAPACITY GATE: 501 villages and 5,001 expenses migrate & reconcile losslessly in TransactionalLedgerRepository", async () => {
  const villages = Array.from({ length: 501 }, (_, i) => ({
    id: `v_${i}`,
    name: `గ్రామం ${i}`,
    day: i % 2 === 0 ? "Monday" : "Tuesday",
  }));
  const borrowers: Record<string, any[]> = {};
  for (let i = 0; i < 501; i++) {
    borrowers[`v_${i}`] = [
      {
        id: `b_${i}`,
        name: `ఖాతాదారు ${i}`,
        loanAmt: 10000,
        startDate: "2026-12-01",
      },
    ];
  }
  const expenses = Array.from({ length: 5001 }, (_, i) => ({
    id: i + 1,
    desc: `Travel #${i}`,
    amt: 100 + (i % 50),
    cat: "travel",
    date: "2026-12-29",
  }));

  const repo = new TransactionalLedgerRepository(new InMemoryTransactionalBackend());
  const started = performance.now();
  const res = await repo.executeMigrationWithRecovery({
    ns: NS,
    rawKeys: {
      [STORAGE_KEYS.DATA]: { villages, borrowers },
      [STORAGE_KEYS.EXP]: expenses,
    },
    sourceVersion: 2,
  });
  const elapsedMs = Math.round((performance.now() - started) * 100) / 100;

  assert.equal(res.success, true);
  assert.equal(res.reconciled, true);
  assert.equal(res.report.counts.villages, 501);
  assert.equal(res.report.counts.expenses, 5001);
  assert.equal(res.report.counts.borrowers, 501);
  assert.equal(res.report.totalLent, 501 * 10000);

  const readBackExp = await repo.readLedgerSlice<any[]>(NS, STORAGE_KEYS.EXP, []);
  assert.equal(readBackExp.length, 5001);
  console.log(
    `[CAPACITY_REPO] 501 villages + 5,001 expenses migrated & reconciled in ${elapsedMs}ms`
  );
});
