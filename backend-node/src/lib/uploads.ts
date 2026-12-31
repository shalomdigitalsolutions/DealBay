import path from "node:path";

const ALLOWED_IMAGES = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_DOCS = new Set([".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx"]);
const SAFE_FOLDER_RE = /^[a-zA-Z0-9_-]{1,40}$/;

export function sanitizeUploadFolder(folder?: string): string {
  const clean = (folder || "general").trim().replace(/^[/\\]+|[/\\]+$/g, "");
  return SAFE_FOLDER_RE.test(clean) ? clean : "general";
}

/**
 * Matches Django common/uploads.py binary magic-byte validation 1:1.
 * Rejects disguised scripts/HTML/SVG and forged PDF/DOCX/DOC uploads.
 */
export function validateUploadBuffer(
  originalName: string,
  buffer: Buffer,
  kind: "image" | "document" = "image",
  maxBytes = 10 * 1024 * 1024
): { ok: true; ext: string } | { ok: false; error: string } {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (buffer.length > maxBytes) {
    return { ok: false, error: "File size must not exceed 10 MB." };
  }
  const ext = path.extname(originalName || "").toLowerCase();
  const allowed = kind === "image" ? ALLOWED_IMAGES : ALLOWED_DOCS;
  if (!allowed.has(ext)) {
    return { ok: false, error: `Unsupported file extension '${ext}'.` };
  }

  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const isPdf = buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  const isZip =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06);
  const isOle =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));

  if ((ext === ".jpg" || ext === ".jpeg") && !isJpeg) {
    return { ok: false, error: "Uploaded file is not a valid JPEG image." };
  }
  if (ext === ".png" && !isPng) {
    return { ok: false, error: "Uploaded file is not a valid PNG image." };
  }
  if (ext === ".webp" && !isWebp) {
    return { ok: false, error: "Uploaded file is not a valid WEBP image." };
  }
  if (ext === ".pdf" && !isPdf) {
    return { ok: false, error: "Uploaded file is not a valid PDF document." };
  }
  if (ext === ".docx" && !isZip) {
    return { ok: false, error: "Uploaded file is not a valid DOCX document." };
  }
  if (ext === ".doc" && !isOle) {
    return { ok: false, error: "Uploaded file is not a valid DOC document." };
  }

  return { ok: true, ext };
}
