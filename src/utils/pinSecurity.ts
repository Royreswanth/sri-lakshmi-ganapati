const HASH_PREFIX = "sha256$";

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function isHashedPin(storedValue: string): boolean {
  return typeof storedValue === "string" && storedValue.startsWith(HASH_PREFIX);
}

/**
 * Computes a salted SHA-256 verifier for a local 4-digit unlock PIN.
 * Note: A 4-digit PIN is strictly a local device privacy screen lock (NOT cloud auth).
 * Cloud access always requires verified Google / Firebase Authentication.
 */
export async function hashPin(pin: string, existingSaltHex?: string): Promise<string> {
  const clean = (pin || "").trim();
  if (!/^[0-9]{4}$/.test(clean)) {
    throw new Error("PIN must be exactly 4 digits.");
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Web Crypto unavailable for PIN hashing.");
  }
  const saltHex =
    existingSaltHex ||
    bytesToHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  const data = new TextEncoder().encode(`${saltHex}:${clean}:lbp_local_lock_v1`);
  const digest = await subtle.digest("SHA-256", data);
  return `${HASH_PREFIX}${saltHex}$${bytesToHex(new Uint8Array(digest))}`;
}

/**
 * Verifies a 4-digit PIN input against either a salted SHA-256 verifier
 * or a legacy plaintext 4-digit PIN (for safe zero-lockout migration).
 */
export async function verifyPinInput(
  inputPin: string,
  storedValue: string
): Promise<{ matched: boolean; needsMigration: boolean }> {
  const clean = (inputPin || "").trim();
  if (!/^[0-9]{4}$/.test(clean) || !storedValue) {
    return { matched: false, needsMigration: false };
  }

  if (isHashedPin(storedValue)) {
    const parts = storedValue.split("$");
    if (parts.length !== 3) return { matched: false, needsMigration: false };
    const [, saltHex] = parts;
    try {
      const candidate = await hashPin(clean, saltHex);
      return { matched: candidate === storedValue, needsMigration: false };
    } catch {
      return { matched: false, needsMigration: false };
    }
  }

  // Legacy plaintext compatibility — signals caller to upgrade after successful unlock
  const matched = clean === storedValue.trim();
  return { matched, needsMigration: matched };
}
