/**
 * Small JSON API client for new code. Auth headers are added automatically,
 * token refresh is handled by the fetch wrapper in lib/auth.ts, and errors
 * surface the server's own message.
 */
export class ApiError extends Error {
  constructor(public status: number, message: string, public data: unknown) {
    super(message);
  }
}

type Body = Record<string, unknown> | unknown[] | undefined;

async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  const token = localStorage.getItem("access_token");
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const d = data as { detail?: unknown; error?: unknown } | null;
    const msg = [d?.detail, d?.error].flat().find((v) => typeof v === "string") as string | undefined;
    throw new ApiError(res.status, msg ?? `HTTP ${res.status}`, data);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: Body = {}) => request<T>("POST", path, body),
  patch: <T>(path: string, body: Body) => request<T>("PATCH", path, body),
  delete: <T = null>(path: string) => request<T>("DELETE", path),
};
