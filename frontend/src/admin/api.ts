// Small fetch layer for the admin app. The global auth wrapper (lib/auth.ts)
// refreshes the access token; here we only shape requests and errors.
import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}` });

/** First readable message in a DRF error body ({detail}, {error}, {field: [..]}). */
export function errorText(data: unknown): string {
  if (!data) return "";
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map(errorText).filter(Boolean).join(" ");
  if (typeof data === "object") {
    const o = data as Record<string, unknown>;
    if (o.detail) return errorText(o.detail);
    if (o.error) return errorText(o.error);
    return Object.values(o).map(errorText).filter(Boolean).join(" ");
  }
  return String(data);
}

type Body = { json?: unknown; form?: FormData };

export async function api<T = unknown>(path: string, method = "GET", body: Body = {}): Promise<T> {
  const headers: Record<string, string> = authHeader();
  let payload: BodyInit | undefined;
  if (body.form) payload = body.form;
  else if (body.json !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body.json);
  }
  const res = await fetch(path, { method, headers, body: payload });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, errorText(data) || res.statusText, data);
  return data as T;
}

export function useApi<T>(key: readonly unknown[], path: string, options: Partial<UseQueryOptions<T>> = {}) {
  return useQuery<T>({ queryKey: key, queryFn: () => api<T>(path), staleTime: 15_000, ...options });
}
