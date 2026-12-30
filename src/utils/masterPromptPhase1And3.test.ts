import test from "node:test";
import assert from "node:assert/strict";
import { createInMemorySampleRepository } from "./sampleRepository.ts";
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
} from "./encryptedBackup.ts";
import { hashPin, isHashedPin, verifyPinInput } from "./pinSecurity.ts";
import {
  STORAGE_KEYS,
  generateBackupPayload,
  restoreBackupPayload,
  validateBackupPayload,
} from "./storage.ts";
import { evaluateSubscriptionAccess } from "./licenseUtils.ts";
import { DEFAULT_PROFILE } from "./storage.ts";

function installMockLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  };
  return store;
}

test("Phase 1.1: InMemorySampleRepository never modifies real localStorage keys", () => {
  const realLedgerJson = JSON.stringify({
    villages: [{ id: "real_v1", name: "Anaparthi", day: "Monday" }],
    borrowers: { real_v1: [{ id: "real_b1", name: "Real Owner Client" }] },
  });
  const store = installMockLocalStorage({
    [STORAGE_KEYS.DATA]: realLedgerJson,
    [STORAGE_KEYS.PIN]: JSON.stringify("4321"),
  });

  const sample = createInMemorySampleRepository("2026-12-29", 1000);
  sample.addExpense({ id: 1, desc: "Demo Tea", amt: 50, cat: "food", date: "2026-12-29" });
  sample.setOpeningBalance("2026-12-29", 9999);
  sample.setData({ villages: [], borrowers: {} });

  // Real localStorage must remain byte-for-byte unchanged
  assert.equal(store.get(STORAGE_KEYS.DATA), realLedgerJson);
  assert.equal(store.get(STORAGE_KEYS.PIN), JSON.stringify("4321"));
  assert.equal(store.size, 2);
});

test("Phase 1.2: hashPin & verifyPinInput hash cleanly and flag legacy plaintext for migration", async () => {
  const hashed = await hashPin("7890");
  assert.equal(isHashedPin(hashed), true);
  assert.ok(!hashed.includes("7890"));

  const okHashed = await verifyPinInput("7890", hashed);
  assert.deepEqual(okHashed, { matched: true, needsMigration: false });

  const badHashed = await verifyPinInput("1111", hashed);
  assert.deepEqual(badHashed, { matched: false, needsMigration: false });

  const legacyMatch = await verifyPinInput("1234", "1234");
  assert.deepEqual(legacyMatch, { matched: true, needsMigration: true });
});

test("Phase 1.4: ordinary subscription expiry enables readOnly while revoked stays locked", () => {
  const expired = evaluateSubscriptionAccess({
    profile: {
      ...DEFAULT_PROFILE,
      subscriptionPlan: "yearly",
      subscriptionStatus: "active",
      subscriptionExpiresAt: "2025-01-01",
    },
    todayStr: "2026-12-29",
  });
  assert.equal(expired.allowed, false);
  assert.equal(expired.reason, "expired");
  assert.equal(expired.readOnly, true);

  const revoked = evaluateSubscriptionAccess({
    profile: {
      ...DEFAULT_PROFILE,
      subscriptionPlan: "yearly",
      subscriptionStatus: "revoked",
      subscriptionExpiresAt: "2027-01-01",
    },
    todayStr: "2026-12-29",
  });
  assert.equal(revoked.allowed, false);
  assert.equal(revoked.reason, "revoked");
  assert.equal(revoked.readOnly, undefined);
});

test("Phase 3.2 & 3.3: backups strip PIN, reject future schema versions, and round-trip AES-256-GCM encryption", async () => {
  installMockLocalStorage({
    [STORAGE_KEYS.DATA]: JSON.stringify({
      villages: [{ id: "v1", name: "Anaparthi", day: "Monday" }],
      borrowers: { v1: [{ id: "b1", name: "Sample" }] },
    }),
    [STORAGE_KEYS.PIN]: JSON.stringify("9876"),
  });

  const payload = generateBackupPayload();
  assert.equal("slg_pin" in payload.keys, false);

  const futureCheck = validateBackupPayload({ version: 99, keys: payload.keys });
  assert.equal(futureCheck.valid, false);
  assert.match(futureCheck.error || "", /future backup version/i);

  const restoreFuture = restoreBackupPayload({ version: 99, keys: payload.keys });
  assert.equal(restoreFuture.success, false);

  const envelope = await encryptBackupPayload(
    { ...payload, keys: { ...payload.keys, slg_pin: "9876" } },
    "Godavari#2026"
  );
  assert.equal(isEncryptedBackupEnvelope(envelope), true);
  assert.equal(envelope.cipher, "AES-256-GCM");

  const decrypted = await decryptBackupPayload(envelope, "Godavari#2026");
  assert.equal("slg_pin" in decrypted.keys, false);
  assert.equal((decrypted.keys.slg_data as any).villages[0].name, "Anaparthi");

  await assert.rejects(
    () => decryptBackupPayload(envelope, "WrongPass123"),
    /Incorrect passphrase/
  );
});
