import type { BusinessProfile } from "../types.ts";
import { getTodayStr } from "./dateUtils";
import { saveOrShareTextFile } from "./platformUtils";

export const STORAGE_KEYS = {
  DATA: "slg_data",
  COLS: "slg_cols",
  EXP: "slg_exp",
  PIN: "slg_pin",
  NEW_LOANS: "slg_newloans",
  PERSONAL: "slg_personal",
  PROFILE: "slg_profile",
  LANG: "slg_lang",
  THEME: "slg_theme",
  WHATSAPP_RULES: "slg_whatsapp_rules",
  RECEIPTS_SENT: "slg_receipts_sent",
  CASH_OPENING: "slg_cash_opening",
} as const;

export const DB = {
  get<T>(key: string, defaultValue: T): T {
    try {
      const val = localStorage.getItem(key);
      if (!val) return defaultValue;
      return JSON.parse(val) as T;
    } catch {
      return defaultValue;
    }
  },

  set<T>(key: string, value: T): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(`Failed to write to localStorage for key: ${key}`, e);
      return false;
    }
  },

  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
};

const twoWeeksLater = new Date();
twoWeeksLater.setDate(twoWeeksLater.getDate() + 14);

export function sanitizeOwnerName(ownerName?: string): string {
  const trimmed = (ownerName || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "owner / partner") {
    return "";
  }
  return trimmed;
}

export const DEFAULT_PROFILE: BusinessProfile = {
  businessName: "LineBook Pro",
  tagline: "Weekly Line Finance",
  ownerName: "",
  phone: "",
  emblem: "linebook",
  brandColor: "#D97706",
  modelType: "sole_owner",
  partners: [],
  workers: [],
  subscriptionPlan: "unsubscribed",
  subscriptionStatus: "unsubscribed",
  subscriptionExpiresAt: "",
  trialEndsAt: getTodayStr(twoWeeksLater),
  lineDaysMode: "specific",
  lineDays: ["Monday", "Tuesday"],
  lineDaysConfigured: false,
  enableDailyCashbook: true,
  lineCycleWeeks: 12,
  loanEntryMode: "principal_total",
};

export interface BackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  keys: Record<string, unknown>;
}

export const CURRENT_BACKUP_SCHEMA_VERSION = 3 as const;

export function generateBackupPayload(options: { includeLocalPin?: boolean } = {}): BackupPayload {
  const { includeLocalPin = false } = options;
  const keysToBackup = [
    STORAGE_KEYS.DATA,
    STORAGE_KEYS.COLS,
    STORAGE_KEYS.EXP,
    ...(includeLocalPin ? [STORAGE_KEYS.PIN] : []),
    STORAGE_KEYS.NEW_LOANS,
    STORAGE_KEYS.PERSONAL,
    STORAGE_KEYS.PROFILE,
    STORAGE_KEYS.LANG,
    STORAGE_KEYS.THEME,
    STORAGE_KEYS.WHATSAPP_RULES,
    STORAGE_KEYS.RECEIPTS_SENT,
    STORAGE_KEYS.CASH_OPENING,
  ];

  const backupData: Record<string, unknown> = {};
  for (const k of keysToBackup) {
    const raw = localStorage.getItem(k);
    if (raw) {
      try {
        backupData[k] = JSON.parse(raw);
      } catch {
        backupData[k] = raw;
      }
    }
  }

  return {
    app: "LineBookPro",
    version: CURRENT_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    keys: backupData,
  };
}

export interface BackupValidationPreview {
  valid: boolean;
  error?: string;
  schemaVersion?: number;
  villagesCount: number;
  borrowersCount: number;
  collectionsCount: number;
  expensesCount: number;
  hasLegacyPinField: boolean;
  warnings: string[];
}

/**
 * Dry-run validator executed before restoring any JSON / cloud / decrypted backup.
 * Rejects unsupported future schema versions and malformed structures without mutating storage.
 */
export function validateBackupPayload(payload: any): BackupValidationPreview {
  const emptyCounts = {
    villagesCount: 0,
    borrowersCount: 0,
    collectionsCount: 0,
    expensesCount: 0,
    hasLegacyPinField: false,
    warnings: [] as string[],
  };

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { valid: false, error: "Invalid backup file: not a JSON object", ...emptyCounts };
  }

  if (
    typeof payload.version === "number" &&
    payload.version > CURRENT_BACKUP_SCHEMA_VERSION
  ) {
    return {
      valid: false,
      schemaVersion: payload.version,
      error: `Unsupported future backup version (v${payload.version}). Please update LineBook Pro first.`,
      ...emptyCounts,
    };
  }

  const keys = payload.keys || payload.data || payload;
  const coreData = keys?.[STORAGE_KEYS.DATA];
  if (!coreData || typeof coreData !== "object" || Array.isArray(coreData)) {
    return {
      valid: false,
      error: "Backup missing valid core data (slg_data)",
      ...emptyCounts,
    };
  }

  const villages = Array.isArray(coreData.villages) ? coreData.villages : [];
  const borrowersMap =
    coreData.borrowers && typeof coreData.borrowers === "object" && !Array.isArray(coreData.borrowers)
      ? coreData.borrowers
      : {};
  const borrowersCount = Object.values(borrowersMap).flat().length;
  const collectionsCount =
    keys?.[STORAGE_KEYS.COLS] && typeof keys[STORAGE_KEYS.COLS] === "object"
      ? Object.keys(keys[STORAGE_KEYS.COLS]).length
      : 0;
  const expensesCount = Array.isArray(keys?.[STORAGE_KEYS.EXP])
    ? keys[STORAGE_KEYS.EXP].length
    : 0;
  const hasLegacyPinField = STORAGE_KEYS.PIN in keys && keys[STORAGE_KEYS.PIN] !== undefined;
  const warnings: string[] = [];
  if (hasLegacyPinField) {
    warnings.push("Backup includes a legacy device PIN field which will be skipped for security.");
  }
  if (villages.length > 500 || expensesCount > 5000) {
    warnings.push(
      `Large book (${villages.length} villages, ${expensesCount} expenses) exceeds single-document cloud snapshot limits.`
    );
  }

  return {
    valid: true,
    schemaVersion: typeof payload.version === "number" ? payload.version : undefined,
    villagesCount: villages.length,
    borrowersCount,
    collectionsCount,
    expensesCount,
    hasLegacyPinField,
    warnings,
  };
}

export function downloadBackupFile(payload: BackupPayload, filename?: string): void {
  const jsonStr = JSON.stringify(payload, null, 2);
  const dateStr = getTodayStr();
  const finalName = filename || `LineBookPro_Backup_${dateStr}.json`;

  void saveOrShareTextFile({
    filename: finalName,
    content: jsonStr,
    mimeType: "application/json",
    title: "LineBook Pro Backup",
    text: `Line Finance database backup dated ${dateStr}`,
  });
}

export async function shareBackupFile(payload: BackupPayload): Promise<boolean> {
  const jsonStr = JSON.stringify(payload, null, 2);
  const dateStr = getTodayStr();
  const fileName = `LineBookPro_Backup_${dateStr}.json`;

  return saveOrShareTextFile({
    filename: fileName,
    content: jsonStr,
    mimeType: "application/json",
    title: "LineBook Pro Backup",
    text: `Line Finance database backup dated ${dateStr}`,
    preferShareSheet: true,
  });
}

export function restoreBackupPayload(payload: any): { success: boolean; message: string; borrowerCount?: number } {
  const preview = validateBackupPayload(payload);
  if (!preview.valid) {
    return { success: false, message: preview.error || "Invalid backup file." };
  }

  const keys = payload.keys || payload.data || payload;

  try {
    const safetySnapshot = generateBackupPayload();
    localStorage.setItem("slg_safety_pre_restore", JSON.stringify(safetySnapshot));

    for (const [k, v] of Object.entries(keys)) {
      if (k === STORAGE_KEYS.PIN || k === "slg_bio_cred_id") {
        // Never overwrite device lock credentials from an imported backup file
        continue;
      }
      if (k.startsWith("slg_") && v !== undefined) {
        localStorage.setItem(k, JSON.stringify(v));
      }
    }

    return {
      success: true,
      message: `Restore successful! Loaded data with ${preview.borrowersCount} borrowers.`,
      borrowerCount: preview.borrowersCount,
    };
  } catch (err: any) {
    return { success: false, message: `Restore error: ${err?.message || "Unknown error"}` };
  }
}

const DEMO_VILLAGES = new Map<string, string>([
  ["v1", "Polamuru (పోలమూరు)"],
  ["v2", "Pippara (పిప్పర)"],
]);

const DEMO_BORROWERS = new Map<string, string>([
  ["b1", "వెంకటేశ్వరరావు (Venkateswara Rao)"],
  ["b2", "నాగమణి (Nagamani)"],
]);

/**
 * Returns true ONLY if the stored ledger contains strictly the untouched preview seed data
 * (Polamuru/Pippara + Venkateswara Rao/Nagamani) with zero user additions or recorded collections.
 * Guarantees real lender data is NEVER wiped.
 */
export function isUntouchedDemoData(
  data: { villages: Array<{ id: string; name: string }>; borrowers: Record<string, Array<{ id: string; name: string }>> },
  collections: Record<string, unknown> = {},
  expenses: unknown[] = [],
  newLoansLog: unknown[] = [],
  personalLog: unknown[] = []
): boolean {
  if (!data || !Array.isArray(data.villages) || data.villages.length === 0) {
    return false;
  }

  if (
    Object.keys(collections || {}).length > 0 ||
    (expenses || []).length > 0 ||
    (newLoansLog || []).length > 0 ||
    (personalLog || []).length > 0
  ) {
    return false;
  }

  // Every village must strictly match the exact seeded IDs and names
  for (const v of data.villages) {
    if (DEMO_VILLAGES.get(v.id) !== v.name) {
      return false;
    }
  }

  // Every borrower must strictly match the exact seeded IDs and names
  const allBorrowers = Object.values(data.borrowers || {}).flat();
  for (const b of allBorrowers) {
    if (DEMO_BORROWERS.get(b.id) !== b.name) {
      return false;
    }
  }

  return true;
}

/**
 * Clears all ledger/testing data from localStorage while keeping an internal safety copy.
 * Optionally resets Business Profile and PIN as well (Factory Reset).
 */
export function clearAllAppData(options: { includeProfileAndPin?: boolean } = {}): void {
  const { includeProfileAndPin = false } = options;

  try {
    const preReset = generateBackupPayload();
    if (Object.keys(preReset.keys).length > 0) {
      localStorage.setItem("slg_safety_pre_reset", JSON.stringify(preReset));
    }
  } catch {}

  const ledgerKeys = [
    STORAGE_KEYS.DATA,
    STORAGE_KEYS.COLS,
    STORAGE_KEYS.EXP,
    STORAGE_KEYS.NEW_LOANS,
    STORAGE_KEYS.PERSONAL,
    STORAGE_KEYS.RECEIPTS_SENT,
    STORAGE_KEYS.CASH_OPENING,
    "slg_last_cloud_backup",
    "slg_local_backup_at",
    "slg_onboarding_dismissed",
  ];

  for (const k of ledgerKeys) {
    DB.remove(k);
  }

  // Clean village/borrower-specific WhatsApp overrides while keeping master preferences
  const existingRules = DB.get<any>(STORAGE_KEYS.WHATSAPP_RULES, null);
  if (existingRules && typeof existingRules === "object") {
    DB.set(STORAGE_KEYS.WHATSAPP_RULES, {
      ...existingRules,
      villageConfigs: {},
      borrowerConfigs: {},
    });
  }

  if (includeProfileAndPin) {
    DB.remove(STORAGE_KEYS.PROFILE);
    DB.remove(STORAGE_KEYS.PIN);
    DB.remove("slg_lender_cloud_id");
  }
}

