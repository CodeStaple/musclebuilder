import { getAccessToken } from "@auth0/nextjs-auth0";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Fired when the API rejects us as unauthenticated (expired/absent session).
// `useAuthRedirect` listens for this and sends the user to the Auth0 login.
const UNAUTHORIZED_EVENT = "mb:unauthorized";
export const AUTH_EVENT = UNAUTHORIZED_EVENT;

export function notifyUnauthorized() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

// The Auth0 SDK manages refresh server-side; we cache the current access token
// in memory and re-fetch it (which transparently refreshes) when it nears
// expiry or when the API rejects it.
let cached: { token: string; expiresAt: number } | null = null;

async function fetchAccessToken(force = false): Promise<string | null> {
  const nowSec = Date.now() / 1000;
  if (!force && cached && cached.expiresAt - 30 > nowSec) return cached.token;
  try {
    const res = await getAccessToken({ includeFullResponse: true });
    cached = { token: res.token, expiresAt: res.expires_at ?? nowSec + 300 };
    return cached.token;
  } catch {
    cached = null;
    return null;
  }
}

/** Access token for callers that bypass `api()` (e.g. SSE streaming). */
export async function getAccessTokenSafe(): Promise<string | null> {
  return fetchAccessToken();
}

async function fetchWithAuth(path: string, options: RequestInit = {}, retried = false): Promise<Response> {
  const token = await fetchAccessToken(retried);
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (res.status === 401 && !retried) {
    cached = null;
    const next = await fetchAccessToken(true);
    if (next) return fetchWithAuth(path, options, true);
    notifyUnauthorized();
  }
  return res;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Sign in required");
    this.name = "UnauthorizedError";
  }
}

function formatApiError(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (typeof d === "object" && d && "msg" in d ? String((d as { msg: string }).msg) : String(d)))
      .join("; ");
  }
  if (detail && typeof detail === "object") return JSON.stringify(detail);
  return fallback;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetchWithAuth(path, options);
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(formatApiError(err.detail, res.statusText || "API error"));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export async function apiForm<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetchWithAuth(path, { method: "POST", body: formData });
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(formatApiError(err.detail, res.statusText || "Upload failed"));
  }
  return res.json();
}
