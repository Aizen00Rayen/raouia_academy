/**
 * Session handling for the short-lived JWT access tokens (15 min).
 *
 * `installAuthFetch()` wraps window.fetch once at startup so every existing
 * `fetch("/api/...", { headers: { Authorization: "Bearer ..." } })` call keeps
 * working without changes:
 *   - the Authorization header is always replaced by the *current* access
 *     token (pages often captured an older one at render time);
 *   - the access token is refreshed shortly before it expires;
 *   - on a 401 the token is refreshed once and the request retried.
 * Refreshes are single-flight: concurrent requests share one refresh call.
 *
 * The refresh token is NOT stored here: the server keeps it in an HttpOnly,
 * SameSite=Strict cookie scoped to /api/auth/, so page scripts (and any XSS)
 * can never read it. Only the short-lived access token is in localStorage.
 */

const ACCESS_KEY = "access_token";
const LEGACY_REFRESH_KEY = "refresh_token"; // pre-cookie sessions, migrated on first refresh
const ROLE_KEY = "user_role";
const EXPIRY_MARGIN_SECONDS = 30;
const NO_AUTH_PATHS = ["/api/auth/login/", "/api/auth/refresh/", "/api/auth/google/", "/api/auth/logout/"];

let nativeFetch: typeof window.fetch = (...args) => window.fetch(...args);
let refreshInFlight: Promise<string | null> | null = null;

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function tokenExpiresSoon(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp !== "number" || payload.exp - Date.now() / 1000 < EXPIRY_MARGIN_SECONDS;
  } catch {
    return true;
  }
}

/** Id of the logged-in user, read from the access token's `user_id` claim. */
export function currentUserId(): number | null {
  const token = storageGet(ACCESS_KEY);
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const id = Number(payload.user_id);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(LEGACY_REFRESH_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem("user_id");
  } catch {
    /* storage unavailable */
  }
}

/** Revokes the refresh token on the server, then clears the local session. */
export async function logout(): Promise<void> {
  const legacy = storageGet(LEGACY_REFRESH_KEY);
  clearSession();
  try {
    // The HttpOnly cookie is sent automatically (same origin) and revoked server-side.
    await nativeFetch("/api/auth/logout/", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(legacy ? { refresh: legacy } : {}),
    });
  } catch {
    /* best effort: the token also expires on its own */
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  const legacy = storageGet(LEGACY_REFRESH_KEY);
  refreshInFlight = (async () => {
    try {
      const res = await nativeFetch("/api/auth/refresh/", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(legacy ? { refresh: legacy } : {}),
      });
      if (!res.ok) {
        if (res.status === 401) clearSession();
        return null;
      }
      const data = await res.json();
      localStorage.setItem(ACCESS_KEY, data.access);
      localStorage.removeItem(LEGACY_REFRESH_KEY); // now held in the HttpOnly cookie
      return data.access as string;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function isApiRequest(url: string): boolean {
  try {
    const u = new URL(url, window.location.origin);
    return u.origin === window.location.origin && u.pathname.startsWith("/api/") &&
      !NO_AUTH_PATHS.some((p) => u.pathname.startsWith(p));
  } catch {
    return false;
  }
}

export function installAuthFetch(): void {
  if ((window as unknown as { __authFetchInstalled?: boolean }).__authFetchInstalled) return;
  (window as unknown as { __authFetchInstalled?: boolean }).__authFetchInstalled = true;
  const original = window.fetch.bind(window);
  nativeFetch = original;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (!isApiRequest(url) || !headers.get("Authorization")?.startsWith("Bearer ")) {
      return original(input, init);
    }

    let access = storageGet(ACCESS_KEY);
    if (access && tokenExpiresSoon(access)) access = (await refreshAccessToken()) ?? access;
    if (access) headers.set("Authorization", `Bearer ${access}`);

    const retryable = input instanceof Request ? input.clone() : input;
    const response = await original(input instanceof Request ? input : url, { ...init, headers });
    if (response.status !== 401) return response;

    const fresh = await refreshAccessToken();
    if (!fresh) return response;
    headers.set("Authorization", `Bearer ${fresh}`);
    return original(retryable instanceof Request ? retryable : url, { ...init, headers });
  };
}
