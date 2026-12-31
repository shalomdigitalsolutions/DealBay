const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  (process.env.NODE_ENV === "production" ? "https://api.dealbay.in/api/v1" : "http://127.0.0.1:3001/api/v1");

const TOKEN_KEY = "dealbay_access_token";
const REFRESH_KEY = "dealbay_refresh_token";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function setStoredTokens(access: string, refresh: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearStoredTokens() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function parseErrorMessage(res: Response): Promise<{ msg: string; data: unknown }> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return { msg: data.detail, data };
    if (typeof data?.message === "string") return { msg: data.message, data };
    if (typeof data === "object" && data !== null) {
      const k = Object.keys(data)[0];
      const v = (data as Record<string, unknown>)[k];
      if (Array.isArray(v) && v.length > 0) return { msg: `${k}: ${v[0]}`, data };
      if (typeof v === "string") return { msg: v, data };
    }
    return { msg: `Request failed (${res.status})`, data };
  } catch {
    return { msg: `Request failed (${res.status})`, data: null };
  }
}

async function tryRefreshToken(): Promise<string | null> {
  const refresh = getStoredRefreshToken();
  if (!refresh) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      clearStoredTokens();
      return null;
    }
    const data = await res.json();
    if (data.access) {
      setStoredTokens(data.access, data.refresh || refresh);
      return data.access;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; isFormData?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, isFormData = false, headers: customHeaders, ...rest } = options;

  const { USE_STATIC_DATA } = await import("@/lib/config");
  if (USE_STATIC_DATA) {
    const { handleStaticApiRequest } = await import("@/data/demo/service");
    const method = (rest.method || "GET").toUpperCase();
    return handleStaticApiRequest<T>(method, path, isFormData ? undefined : rest.body);
  }
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (!skipAuth) {
    const token = getStoredAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  if (customHeaders) {
    Object.assign(headers, customHeaders as Record<string, string>);
  }

  const url = path.startsWith("http") ? path : `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  let res = await fetch(url, { ...rest, headers });

  if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
    const newAccess = await tryRefreshToken();
    if (newAccess) {
      headers["Authorization"] = `Bearer ${newAccess}`;
      res = await fetch(url, { ...rest, headers });
    }
  }

  if (!res.ok) {
    const { msg, data } = await parseErrorMessage(res);
    throw new ApiError(msg, res.status, data);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string, opts?: RequestInit & { skipAuth?: boolean }) =>
    apiRequest<T>(path, { method: "GET", ...opts }),
  post: <T>(path: string, body?: unknown, opts?: RequestInit & { skipAuth?: boolean }) =>
    apiRequest<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined, ...opts }),
  patch: <T>(path: string, body?: unknown, opts?: RequestInit) =>
    apiRequest<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined, ...opts }),
  delete: <T>(path: string, opts?: RequestInit) => apiRequest<T>(path, { method: "DELETE", ...opts }),
  upload: async (file: File, folder = "general", kind: "image" | "document" = "image"): Promise<string> => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", folder);
    fd.append("kind", kind);
    const data = await apiRequest<{ url: string }>("/upload/", {
      method: "POST",
      body: fd,
      isFormData: true,
    });
    return data.url;
  },
};
