import { request, type Dispatcher } from "undici";
import { parseRetryAfter, type TransportOutcome } from "@whk/domain";
import { BlockedAddressError } from "./ssrf-agent";

export const MAX_RESPONSE_BYTES = 4_096;

export interface SendInput<THeaders extends object = Record<string, string>> {
  url: string;
  headers: THeaders;
  body: string;
  timeoutMs: number;
  dispatcher: Dispatcher;
  now: () => Date;
}

/**
 * Uses undici.request(), which does not follow redirects.
 * Caps the response body.
 * Maps every transport failure to a TransportOutcome;
 * never throws for expected failures.
 */
export async function send<THeaders extends object>(
  input: SendInput<THeaders>,
): Promise<{ outcome: TransportOutcome; responseBody: string | null; latencyMs: number }> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, input.timeoutMs);

  try {
    const res = await request(input.url, {
      method: "POST",
      headers: { ...input.headers, "content-type": "application/json" },
      body: input.body,
      dispatcher: input.dispatcher,
      signal: controller.signal,
      headersTimeout: input.timeoutMs,
      bodyTimeout: input.timeoutMs,
    });

    const text = await readCapped(res.body, MAX_RESPONSE_BYTES);
    const retryAfter = parseRetryAfter(headerValue(res.headers["retry-after"]), input.now());
    return {
      outcome: {
        kind: "response",
        status: res.statusCode,
        retryAfterSeconds: retryAfter,
      },
      responseBody: text.body,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return { outcome: mapError(err), responseBody: null, latencyMs: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

function headerValue(v: string | string[] | undefined): string | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v[0] : v;
}

async function readCapped(
  body: Dispatcher.ResponseData["body"],
  maxBytes: number,
): Promise<{ body: string; truncated: boolean }> {
  let total = 0;
  const chunks: Buffer[] = [];
  let truncated = false;
  for await (const chunk of body) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    if (total + buf.length > maxBytes) {
      chunks.push(buf.subarray(0, Math.max(0, maxBytes - total)));
      truncated = true;
      break;
    }
    chunks.push(buf);
    total += buf.length;
  }
  return { body: Buffer.concat(chunks).toString("utf8"), truncated };
}

function mapError(err: unknown): TransportOutcome {
  if (err instanceof BlockedAddressError) return { kind: "blocked_address" };
  if (err instanceof Error) {
    if (err.name === "AbortError" || err.name === "TimeoutError") return { kind: "timeout" };
    const code = (err as NodeJS.ErrnoException).code ?? err.name;
    return { kind: "network_error", code };
  }
  return { kind: "network_error", code: "unknown" };
}
