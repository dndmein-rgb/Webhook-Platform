import dns from "node:dns/promises";
import { isIpLiteral, isPublicIp } from "@whk/domain";
import { withTimeout } from "../../lib/async.js";
import { AppError } from "../../lib/errors.js";

export type Resolver = (hostname: string) => Promise<readonly string[]>;

export const systemResolver: Resolver = async (hostname) => {
  const records = await dns.lookup(hostname, { all: true, order: "verbatim" });
  return records.map((r) => r.address);
};

export const DNS_TIMEOUT_MS = 3_000;

export function endpointUrlRejected(reason: string): AppError {
  return new AppError(422, "endpoint_url_rejected", "Endpoint URL is not allowed", {
    details: { reason },
  });
}

/**
 * Creation-time check only. DNS can change later, so the connect-time check in the
 * delivery worker (Phase 4) is the authoritative one.
 */
export async function assertHostResolvesPublicly(
  hostname: string,
  resolve: Resolver,
  timeoutMs = DNS_TIMEOUT_MS,
): Promise<void> {
  if (isIpLiteral(hostname)) return; // already validated by the domain layer

  let addresses: readonly string[];
  try {
    addresses = await withTimeout(resolve(hostname), timeoutMs, () => new Error("dns timeout"));
  } catch {
    throw endpointUrlRejected("unresolvable_host");
  }

  if (addresses.length === 0) throw endpointUrlRejected("unresolvable_host");
  if (!addresses.every((ip) => isPublicIp(ip))) throw endpointUrlRejected("blocked_address");
}
