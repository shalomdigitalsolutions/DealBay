import crypto from "node:crypto";
import bcrypt from "bcryptjs";

/**
 * Supports BOTH:
 *  - Existing Django hashes: pbkdf2_sha256$<iterations>$<salt>$<base64_digest>
 *  - Modern Node.js hashes : bcrypt ($2a$/$2b$/$2y$)
 * Returns `needsUpgrade: true` when a Django PBKDF2 hash matches so login can
 * transparently re-hash to bcrypt — ZERO forced password resets!
 */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(
  plain: string,
  encoded: string
): Promise<{ valid: boolean; needsUpgrade: boolean }> {
  if (!encoded) return { valid: false, needsUpgrade: false };

  if (encoded.startsWith("pbkdf2_sha256$")) {
    const parts = encoded.split("$");
    if (parts.length !== 4) return { valid: false, needsUpgrade: false };
    const iterations = Number.parseInt(parts[1], 10);
    const salt = parts[2];
    const expectedB64 = parts[3];
    if (!Number.isFinite(iterations) || iterations <= 0 || !salt || !expectedB64) {
      return { valid: false, needsUpgrade: false };
    }
    const derived = crypto.pbkdf2Sync(plain, salt, iterations, 32, "sha256");
    const expected = Buffer.from(expectedB64, "base64");
    if (derived.length !== expected.length) return { valid: false, needsUpgrade: false };
    const valid = crypto.timingSafeEqual(derived, expected);
    return { valid, needsUpgrade: valid };
  }

  if (encoded.startsWith("$2a$") || encoded.startsWith("$2b$") || encoded.startsWith("$2y$")) {
    const normalized = encoded.startsWith("$2y$") ? `$2b$${encoded.slice(4)}` : encoded;
    const valid = await bcrypt.compare(plain, normalized);
    return { valid, needsUpgrade: false };
  }

  return { valid: false, needsUpgrade: false };
}
