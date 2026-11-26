import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Listener = (token: string | null) => void;

/**
 * The access token lives only in this module's memory. It is never written to
 * localStorage or sessionStorage, so an XSS payload cannot read it from storage.
 */
let accessToken: string | null = null;
const listeners = new Set<Listener>();
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
  listeners.forEach((listener) => {
    listener(token);
  });
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function subscribeToken(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSessionLostHandler(handler: () => void): void {
  onSessionLost = handler;
}

// Single in-flight refresh. Many parallel 401s must trigger one refresh call,
// otherwise the server's reuse detection would revoke the whole family.
let refreshing: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    try {
      const res = await fetch("/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        setAccessToken(null);
        return null;
      }
      const body = (await res.json()) as { accessToken: string };
      setAccessToken(body.accessToken);
      return body.accessToken;
    } catch {
      setAccessToken(null);
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Skip auth and the refresh retry. Used for login, register and refresh itself. */
  anonymous?: boolean;
}

async function rawFetch(
  path: string,
  opts: RequestOptions,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {};

  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
  }

  if (token && !opts.anonymous) {
    headers.authorization = `Bearer ${token}`;
  }

  return fetch(path, {
    method: opts.method ?? "GET",
    headers,
    credentials: "include",
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
}

async function parseError(res: Response): Promise<ApiError> {
  let body: ApiErrorBody | undefined;
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    // non-JSON error body
  }
  return new ApiError(
    res.status,
    body?.error.code ?? "http_error",
    body?.error.message ?? `Request failed with ${String(res.status)}`,
    body?.error.details,
  );
}

/**
 * Authenticated JSON request. On 401 it refreshes once and retries once.
 * If the refresh fails, the session-lost handler runs and the 401 is thrown.
 */
export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res = await rawFetch(path, opts, accessToken);

  if (res.status === 401 && !opts.anonymous) {
    const fresh = await refreshAccessToken();
    if (fresh) {
      res = await rawFetch(path, opts, fresh);
    } else {
      onSessionLost?.();
      throw await parseError(res);
    }
  }

  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}
