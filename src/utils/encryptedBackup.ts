import type { BackupPayload } from "./storage.ts";

export const ENCRYPTED_BACKUP_FORMAT = "LineBookProEncryptedBackup" as const;
export const ENCRYPTED_BACKUP_VERSION = 1 as const;
const PBKDF2_ITERATIONS = 100_000;

export interface EncryptedBackupEnvelope {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: typeof ENCRYPTED_BACKUP_VERSION;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  cipher: "AES-256-GCM";
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  createdAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Secure Web Crypto API is unavailable in this environment.");
  }
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts a sanitized BackupPayload using AES-256-GCM with a PBKDF2-SHA256 derived key.
 * Strips PIN/credentials before encrypting so portable backups never carry device unlock secrets.
 */
export async function encryptBackupPayload(
  payload: BackupPayload,
  passphrase: string
): Promise<EncryptedBackupEnvelope> {
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 6) {
    throw new Error("Backup passphrase must be at least 6 characters.");
  }

  const sanitizedKeys: Record<string, unknown> = { ...(payload.keys || {}) };
  delete sanitizedKeys.slg_pin;
  delete sanitizedKeys.slg_bio_cred_id;

  const cleanPayload: BackupPayload = {
    ...payload,
    keys: sanitizedKeys,
  };

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(cleanPass, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(cleanPayload));
  const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    plaintext
  );

  return {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_VERSION,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    cipher: "AES-256-GCM",
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(encryptedBuffer)),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Decrypts and validates an encrypted portable backup envelope.
 * Rejects wrong passphrases, tampered ciphertexts, or unsupported future format versions.
 */
export async function decryptBackupPayload(
  envelope: unknown,
  passphrase: string
): Promise<BackupPayload> {
  if (!envelope || typeof envelope !== "object") {
    throw new Error("Invalid encrypted backup file.");
  }
  const env = envelope as Partial<EncryptedBackupEnvelope>;
  if (env.format !== ENCRYPTED_BACKUP_FORMAT) {
    throw new Error("File is not a LineBook Pro encrypted backup.");
  }
  if (typeof env.version !== "number" || env.version > ENCRYPTED_BACKUP_VERSION) {
    throw new Error(`Unsupported backup encryption version (${String(env.version)}). Please update the app.`);
  }
  if (!env.saltBase64 || !env.ivBase64 || !env.ciphertextBase64 || !env.iterations) {
    throw new Error("Encrypted backup metadata is incomplete or corrupted.");
  }

  const salt = base64ToBytes(env.saltBase64);
  const iv = base64ToBytes(env.ivBase64);
  const ciphertext = base64ToBytes(env.ciphertextBase64);
  const key = await deriveAesKey(passphrase.trim(), salt, env.iterations);

  try {
    const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const json = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(json) as BackupPayload;
  } catch {
    throw new Error("Incorrect passphrase or corrupted backup file.");
  }
}

export function isEncryptedBackupEnvelope(raw: unknown): raw is EncryptedBackupEnvelope {
  return Boolean(
    raw &&
      typeof raw === "object" &&
      (raw as Partial<EncryptedBackupEnvelope>).format === ENCRYPTED_BACKUP_FORMAT
  );
}
