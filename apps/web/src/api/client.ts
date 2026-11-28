import type { ApiErrorBody } from "./types";

/**
 * Empty string = same origin (the Vite proxy in dev and preview).
 * Set VITE_API_URL to call a separate API host directly.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "";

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

  /** True when the request never reached the API (offline, DNS, CORS, proxy down). */
  get isNetwork(): boolean {
    return this.status === 0;
  }
}

type Listener = (token: string | null) => void;

let accessToken: string | null = null;
const listeners = new Set<Listener>();
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
  listeners.forEach((l) => {
    l(token);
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

let refreshing: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${BASE}/v1/auth/refresh`, {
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
  anonymous?: boolean;
  headers?: Record<string, string>;
}

async function rawFetch(
  path: string,
  opts: RequestOptions,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = { ...opts.headers };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (token && !opts.anonymous) headers.authorization = `Bearer ${token}`;

  return fetch(`${BASE}${path}`, {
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
    // non-JSON body
  }
  return new ApiError(
    res.status,
    body?.error.code ?? "http_error",
    body?.error.message ?? `Request failed with ${String(res.status)}`,
    body?.error.details,
  );
}

function networkError(): ApiError {
  return new ApiError(
    0,
    "network_error",
    "Cannot reach the API. Check that the API container is running on port 3000.",
  );
}

/** Authenticated JSON request. Refreshes once on 401, then retries. */
export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await rawFetch(path, opts, accessToken);
  } catch {
    throw networkError();
  }

  if (res.status === 401 && !opts.anonymous) {
    const fresh = await refreshAccessToken();
    if (!fresh) {
      onSessionLost?.();
      throw await parseError(res);
    }
    try {
      res = await rawFetch(path, opts, fresh);
    } catch {
      throw networkError();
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
