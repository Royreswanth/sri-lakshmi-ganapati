import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  SAAS_BOUNDARY_AUDIT_NOTES,
  canPerformWorkspaceAction,
  isValidWorkspaceRole,
  stripForbiddenPrivilegeKeys,
} from "./rbacUtils.ts";
import {
  buildChunkedBackup,
  uploadChunkedBackupWithAdapter,
} from "./chunkedBackup.ts";
import { STORAGE_KEYS } from "./storage.ts";

const draftRulesPath = path.resolve(process.cwd(), "DRAFT_chunked_firestore.rules");
const blueprintPath = path.resolve(process.cwd(), "firebase-blueprint.json");
const draftRulesText = fs.readFileSync(draftRulesPath, "utf8");
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, "utf8"));

test("Phase 4 RBAC: fail-closed matrix separates owner, manager, collector, accountant, and unknown roles", () => {
  assert.equal(isValidWorkspaceRole("owner"), true);
  assert.equal(isValidWorkspaceRole("super_hacker"), false);

  // Unknown role denied everywhere
  assert.equal(
    canPerformWorkspaceAction({ role: "unknown", action: "view_ledger" }).allowed,
    false
  );

  // Collector can record collections, cannot delete borrowers, export backups, or reopen closing
  assert.equal(
    canPerformWorkspaceAction({ role: "collector", action: "record_collection" }).allowed,
    true
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "collector", action: "delete_borrower_or_village" }).allowed,
    false
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "collector", action: "export_backup" }).allowed,
    false
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "collector", action: "approve_reopen_closing" }).allowed,
    false
  );

  // Accountant is read-only + export + audit log
  assert.equal(
    canPerformWorkspaceAction({ role: "accountant", action: "view_reports" }).allowed,
    true
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "accountant", action: "export_backup" }).allowed,
    true
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "accountant", action: "create_or_edit_loan" }).allowed,
    false
  );

  // Ordinary subscription expiry keeps view/export/renewal alive, blocks edits
  assert.equal(
    canPerformWorkspaceAction({ role: "owner", action: "export_backup", readOnly: true }).allowed,
    true
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "owner", action: "record_collection", readOnly: true }).allowed,
    false
  );

  // Revoked account blocks ledger access & exports, allows renewal/support only
  assert.equal(
    canPerformWorkspaceAction({ role: "owner", action: "export_backup", revoked: true }).allowed,
    false
  );
  assert.equal(
    canPerformWorkspaceAction({ role: "owner", action: "manage_subscription", revoked: true }).allowed,
    true
  );
});

test("Phase 4 Boundary: stripForbiddenPrivilegeKeys removes privilege-escalation fields", () => {
  const { cleaned, stripped } = stripForbiddenPrivilegeKeys({
    businessName: "Anaparthi Line",
    isAdmin: true,
    role: "owner",
    subscriptionOverride: "lifetime",
    grantedBy: "spoofed_uid",
    phone: "9876543210",
  });
  assert.deepEqual(cleaned, { businessName: "Anaparthi Line", phone: "9876543210" });
  assert.deepEqual(stripped.sort(), ["grantedBy", "isAdmin", "role", "subscriptionOverride"]);
  assert.ok(SAAS_BOUNDARY_AUDIT_NOTES.some((n) => n.id === "client_activation_key_secret"));
});

test("Phase 4 Fix Verification: uploadChunkedBackupWithAdapter uses create phase then transition phase", async () => {
  const bundle = await buildChunkedBackup({
    payload: {
      app: "LineBookPro",
      version: 3,
      exportedAt: "2026-12-30T00:00:00.000Z",
      keys: {
        [STORAGE_KEYS.DATA]: {
          villages: [{ id: "v1", name: "Polamuru", day: "Monday" }],
          borrowers: { v1: [{ id: "b1", name: "Rao", loanAmt: 10000 }] },
        },
        [STORAGE_KEYS.EXP]: [],
      },
    },
    ownerId: "uid_1",
    businessName: "Godavari Test",
    deviceId: "LBP-TEST-0001",
  });

  const manifestCalls: Array<{ status: string; phase?: string }> = [];
  const storedChunks = new Map<string, any>();

  await uploadChunkedBackupWithAdapter(bundle, {
    writeManifest: async (m, phase) => {
      manifestCalls.push({ status: m.status, phase });
    },
    writeChunk: async (_id, c) => {
      storedChunks.set(c.chunkId, c);
    },
    readManifest: async () => null,
    readChunks: async () => Array.from(storedChunks.values()),
  });

  assert.deepEqual(manifestCalls, [
    { status: "uploading", phase: "create" },
    { status: "complete", phase: "transition" },
  ]);
});

test("Phase 4 Dirty Dozen #15-#19: DRAFT_chunked_firestore.rules & firebase-blueprint.json stay synchronized and hardened", () => {
  // Blueprint sync
  assert.ok(blueprint.entities.ChunkedBackupManifest);
  assert.ok(blueprint.entities.BackupChunk);
  assert.ok(blueprint.firestore["/users/{userId}/backup_manifests/{backupId}"]);
  assert.ok(blueprint.firestore["/users/{userId}/backup_manifests/{backupId}/chunks/{chunkId}"]);

  // No raw dataJson blobs
  assert.ok(!draftRulesText.includes("dataJson"));

  // Create forces status == 'uploading' + parent Master Gate existsAfter/getAfter
  assert.match(draftRulesText, /incoming\(\)\.status\s*==\s*'uploading'/);
  assert.match(draftRulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  assert.match(draftRulesText, /getAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)\.data\.ownerId\s*==\s*request\.auth\.uid/);

  // Terminal-state lock + immutable createdAt + status/updatedAt only update
  assert.match(draftRulesText, /existing\(\)\.status\s*==\s*'uploading'/);
  assert.match(draftRulesText, /incoming\(\)\.status\s*in\s*\['complete',\s*'failed'\]/);
  assert.match(draftRulesText, /incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/);
  assert.match(draftRulesText, /incoming\(\)\.rootChecksumSha256\s*==\s*existing\(\)\.rootChecksumSha256/);
  assert.match(draftRulesText, /affectedKeys\(\)\.hasOnly\(\['status',\s*'updatedAt'\]\)/);

  // Chunk immutability, XOR items/entries, SHA-256 hex check, non-negative counts
  assert.match(draftRulesText, /allow\s+update:\s*if\s*false;/);
  assert.match(draftRulesText, /\(\('items'\s+in\s+data\)\s*!=\s*\('entries'\s+in\s+data\)\)/);
  assert.match(draftRulesText, /isValidSha256\(data\.checksumSha256\)/);
  assert.match(draftRulesText, /isNonNegCount\(data\.counts\.villagesCount,/);
  assert.match(draftRulesText, /data\.status\s*==\s*'uploading'/);
});
