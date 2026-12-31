export interface CursorPayload {
  f?: number;
  t?: string;
  p?: string;
  v?: number;
  id: number;
}

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8")
    .toString("base64url");
}

export function decodeCursor(token: string): CursorPayload | null {
  try {
    const raw = Buffer.from(token, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as CursorPayload;
    if (typeof parsed !== "object" || parsed === null || typeof parsed.id !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parsePageParams(query: Record<string, unknown>, defaultSize = 24, maxSize = 100) {
  const pageRaw = Number.parseInt(String(query.page ?? "1"), 10);
  const sizeRaw = Number.parseInt(String(query.page_size ?? defaultSize), 10);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const pageSize = Number.isFinite(sizeRaw) ? Math.min(maxSize, Math.max(1, sizeRaw)) : defaultSize;
  return { page, pageSize, skip: (page - 1) * pageSize };
}
