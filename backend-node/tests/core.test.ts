import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { TTLCache } from "../src/lib/cache";
import { decodeCursor, encodeCursor } from "../src/lib/pagination";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { sanitizeUploadFolder, validateUploadBuffer } from "../src/lib/uploads";

describe("Django-compatible password verification", () => {
  it("verifies real Django pbkdf2_sha256$ hashes and flags bcrypt upgrade", async () => {
    const salt = "dealbaySalt123";
    const iter = 10000;
    const digest = crypto.pbkdf2Sync("Secret@2026", salt, iter, 32, "sha256").toString("base64");
    const djangoHash = `pbkdf2_sha256$${iter}$${salt}$${digest}`;

    const ok = await verifyPassword("Secret@2026", djangoHash);
    expect(ok).toEqual({ valid: true, needsUpgrade: true });

    const bad = await verifyPassword("WrongPassword", djangoHash);
    expect(bad).toEqual({ valid: false, needsUpgrade: false });
  });

  it("hashes and verifies bcrypt passwords without upgrade flag", async () => {
    const hashed = await hashPassword("ModernPass!2026");
    expect(hashed.startsWith("$2")).toBe(true);
    expect(await verifyPassword("ModernPass!2026", hashed)).toEqual({
      valid: true,
      needsUpgrade: false,
    });
  });
});

describe("In-process TTL cache (Redis replacement)", () => {
  it("stores, reads, invalidates by prefix, and clears", () => {
    const c = new TTLCache(10);
    c.set("dealbay:classifieds:categories", [1, 2], 60);
    c.set("dealbay:classifieds:active_count", 42, 60);
    c.set("dealbay:homepage:aggregate", { ok: true }, 60);

    expect(c.get("dealbay:classifieds:active_count")).toBe(42);
    expect(c.invalidatePrefix("dealbay:classifieds:")).toBe(2);
    expect(c.get("dealbay:classifieds:active_count")).toBeNull();
    expect(c.get("dealbay:homepage:aggregate")).toEqual({ ok: true });
  });
});

describe("Keyset cursor pagination", () => {
  it("round-trips opaque base64url cursors cleanly", () => {
    const tok = encodeCursor({ f: 1, t: "2026-12-30T10:00:00.000Z", id: 999 });
    expect(decodeCursor(tok)).toEqual({ f: 1, t: "2026-12-30T10:00:00.000Z", id: 999 });
    expect(decodeCursor("not-valid-base64!!!")).toBeNull();
  });
});

describe("Upload binary magic-byte validator", () => {
  it("rejects forged PDF and path-traversal folders while accepting real PDF/PNG", () => {
    expect(sanitizeUploadFolder("../../etc/passwd")).toBe("general");
    expect(sanitizeUploadFolder("classifieds")).toBe("classifieds");

    const fakePdf = validateUploadBuffer("fake.pdf", Buffer.from("not a pdf"), "document");
    expect(fakePdf.ok).toBe(false);

    const realPdf = validateUploadBuffer("ok.pdf", Buffer.from("%PDF-1.7\n"), "document");
    expect(realPdf).toEqual({ ok: true, ext: ".pdf" });

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(validateUploadBuffer("pic.png", pngHeader, "image")).toEqual({ ok: true, ext: ".png" });
  });
});
