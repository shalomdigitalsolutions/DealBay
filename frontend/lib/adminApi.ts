const ADMIN_API_BASE =
  process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  (process.env.NODE_ENV === "production" ? "https://api.dealbay.in/api/v1" : "http://127.0.0.1:3001/api/v1");

const ADMIN_ACCESS_KEY = "dealbay_admin_access_token";
const ADMIN_REFRESH_KEY = "dealbay_admin_refresh_token";

export class AdminApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function getAdminAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ADMIN_ACCESS_KEY);
}

export function getAdminRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ADMIN_REFRESH_KEY);
}

export function setAdminTokens(access: string, refresh: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ADMIN_ACCESS_KEY, access);
  localStorage.setItem(ADMIN_REFRESH_KEY, refresh);
}

export function clearAdminTokens() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ADMIN_ACCESS_KEY);
  localStorage.removeItem(ADMIN_REFRESH_KEY);
}

async function parseErr(res: Response): Promise<{ msg: string; data: unknown }> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return { msg: data.detail, data };
    if (typeof data?.message === "string") return { msg: data.message, data };
    if (Array.isArray(data) && data.length) return { msg: String(data[0]), data };
    if (data && typeof data === "object") {
      const k = Object.keys(data)[0];
      const v = (data as Record<string, unknown>)[k];
      if (Array.isArray(v) && v.length) return { msg: `${k}: ${v[0]}`, data };
      if (typeof v === "string") return { msg: v, data };
    }
    return { msg: `Request failed (${res.status})`, data };
  } catch {
    return { msg: `Request failed (${res.status})`, data: null };
  }
}

async function refreshAdminToken(): Promise<string | null> {
  const refresh = getAdminRefreshToken();
  if (!refresh) return null;
  try {
    const res = await fetch(`${ADMIN_API_BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      clearAdminTokens();
      return null;
    }
    const data = await res.json();
    if (data.access) {
      setAdminTokens(data.access, data.refresh || refresh);
      return data.access;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function adminFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, headers: extraHeaders, ...rest } = options;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!skipAuth) {
    const token = getAdminAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  if (extraHeaders) Object.assign(headers, extraHeaders as Record<string, string>);

  const url = `${ADMIN_API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  let res = await fetch(url, { ...rest, headers });

  if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
    const newAccess = await refreshAdminToken();
    if (newAccess) {
      headers["Authorization"] = `Bearer ${newAccess}`;
      res = await fetch(url, { ...rest, headers });
    }
  }

  if (!res.ok) {
    const { msg, data } = await parseErr(res);
    throw new AdminApiError(msg, res.status, data);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const adminApi = {
  get: <T>(path: string, skipAuth = false) =>
    adminFetch<T>(path, { method: "GET", skipAuth }),
  post: <T>(path: string, body?: unknown, skipAuth = false) =>
    adminFetch<T>(path, {
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      skipAuth,
    }),
  patch: <T>(path: string, body?: unknown) =>
    adminFetch<T>(path, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => adminFetch<T>(path, { method: "DELETE" }),
  downloadCsv: async (dataset: string) => {
    const token = getAdminAccessToken();
    const res = await fetch(`${ADMIN_API_BASE}/admin-portal/super-admin/export/${dataset}/`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new AdminApiError(`Export failed (${res.status})`, res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dealbay-${dataset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
