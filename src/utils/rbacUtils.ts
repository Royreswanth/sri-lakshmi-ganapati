/**
 * Phase 4: Role-Based Access Control (RBAC) & SaaS Boundary Policy.
 *
 * IMPORTANT SECURITY HONESTY NOTE:
 * Client-side role checks improve UX and prevent accidental misuse inside a shared book,
 * but they are NOT a security boundary against a determined user inspecting client JS.
 * True enforcement requires server-side Firestore Security Rules (owner/member docs)
 * and Cloud Functions / custom backend APIs for license issuance & billing webhooks.
 */

export type WorkspaceRole = "owner" | "manager" | "collector" | "accountant";

export type WorkspacePermission =
  | "view_ledger"
  | "record_collection"
  | "edit_saved_collection"
  | "create_or_edit_loan"
  | "override_loan_terms"
  | "delete_borrower_or_village"
  | "view_reports"
  | "export_backup"
  | "restore_backup"
  | "view_audit_log"
  | "approve_reopen_closing"
  | "manage_staff_and_roles"
  | "manage_subscription";

const ROLE_PERMISSION_SETS: Record<WorkspaceRole, ReadonlySet<WorkspacePermission>> = {
  owner: new Set<WorkspacePermission>([
    "view_ledger",
    "record_collection",
    "edit_saved_collection",
    "create_or_edit_loan",
    "override_loan_terms",
    "delete_borrower_or_village",
    "view_reports",
    "export_backup",
    "restore_backup",
    "view_audit_log",
    "approve_reopen_closing",
    "manage_staff_and_roles",
    "manage_subscription",
  ]),
  manager: new Set<WorkspacePermission>([
    "view_ledger",
    "record_collection",
    "edit_saved_collection",
    "create_or_edit_loan",
    "view_reports",
    "view_audit_log",
    "approve_reopen_closing",
  ]),
  collector: new Set<WorkspacePermission>([
    "view_ledger",
    "record_collection",
  ]),
  accountant: new Set<WorkspacePermission>([
    "view_ledger",
    "view_reports",
    "export_backup",
    "view_audit_log",
  ]),
};

/** Permissions retained when an ordinary subscription expires (read-only export mode). */
export const READ_ONLY_EXPIRY_PERMISSIONS: ReadonlySet<WorkspacePermission> = new Set([
  "view_ledger",
  "view_reports",
  "export_backup",
  "view_audit_log",
  "manage_subscription",
]);

export const WORKSPACE_ROLE_LABELS: Record<
  WorkspaceRole,
  { en: string; te: string }
> = {
  owner: { en: "Owner", te: "యజమాని (Owner)" },
  manager: { en: "Manager", te: "మేనేజర్ (Manager)" },
  collector: { en: "Line Collector", te: "లైన్ వసూలు ఏజెంట్" },
  accountant: { en: "Accountant (Read-Only)", te: "అకౌంటెంట్ (చదవడం మాత్రమే)" },
};

export function isValidWorkspaceRole(role: unknown): role is WorkspaceRole {
  return (
    role === "owner" ||
    role === "manager" ||
    role === "collector" ||
    role === "accountant"
  );
}

/**
 * Default-deny permission evaluator.
 * - Rejects unknown/missing roles.
 * - On ordinary subscription expiry (`readOnly: true`), permits strictly read/export/renewal.
 * - On revoked accounts (`revoked: true`), denies everything except viewing/renewing subscription.
 */
export function canPerformWorkspaceAction(params: {
  role: WorkspaceRole | string | null | undefined;
  action: WorkspacePermission;
  readOnly?: boolean;
  revoked?: boolean;
}): { allowed: boolean; reason: string } {
  const { role, action, readOnly = false, revoked = false } = params;

  if (!isValidWorkspaceRole(role)) {
    return { allowed: false, reason: "Unknown or unassigned role (default deny)." };
  }

  if (revoked) {
    return action === "manage_subscription"
      ? { allowed: true, reason: "Renewal/support contact allowed." }
      : { allowed: false, reason: "Account is revoked or suspended." };
  }

  const roleSet = ROLE_PERMISSION_SETS[role];
  if (!roleSet.has(action)) {
    return {
      allowed: false,
      reason: `Role "${role}" does not have permission for "${action}".`,
    };
  }

  if (readOnly && !READ_ONLY_EXPIRY_PERMISSIONS.has(action)) {
    return {
      allowed: false,
      reason: "Subscription expired: read-only export mode prevents new edits.",
    };
  }

  return { allowed: true, reason: "Allowed." };
}

/**
 * Ensures client payloads never inject privileged role/entitlement fields into user-writable docs.
 */
export const FORBIDDEN_CLIENT_PRIVILEGE_KEYS = [
  "isAdmin",
  "admin",
  "role",
  "roles",
  "subscriptionOverride",
  "planOverride",
  "grantedBy",
  "email_verified",
] as const;

export function stripForbiddenPrivilegeKeys(
  record: Record<string, unknown>
): { cleaned: Record<string, unknown>; stripped: string[] } {
  const cleaned: Record<string, unknown> = {};
  const stripped: string[] = [];
  const forbidden = new Set<string>(FORBIDDEN_CLIENT_PRIVILEGE_KEYS);
  for (const [k, v] of Object.entries(record || {})) {
    if (forbidden.has(k)) {
      stripped.push(k);
    } else {
      cleaned[k] = v;
    }
  }
  return { cleaned, stripped };
}

/**
 * Explicitly documents known client-side SaaS boundary gaps that require backend infrastructure.
 */
export const SAAS_BOUNDARY_AUDIT_NOTES = [
  {
    id: "client_activation_key_secret",
    severity: "high" as const,
    area: "src/utils/licenseUtils.ts",
    summary:
      "Offline activation key signature secret ships in client JS. Replace with server-issued signed tokens or Cloud Functions + payment webhooks before commercial scale.",
  },
  {
    id: "public_device_grant_get",
    severity: "medium" as const,
    area: "firestore.rules (/device_grants/{deviceId})",
    summary:
      "Allows unauthenticated get by exact 13-char code for APK onboarding. Keep zero PII on /device_grants and migrate to authenticated anonymous/custom-token device binding when backend is deployed.",
  },
  {
    id: "admin_email_bootstrap",
    severity: "medium" as const,
    area: "firestore.rules (isAdmin)",
    summary:
      "Uses verified Google email check for single-owner admin bootstrap. Transition to dedicated /admins/{uid} server-managed docs for multi-admin operations.",
  },
] as const;
