import { isBlockedHostname, isIpLiteral, isPublicIp } from "./ssrf-rules";

export const MAX_ENDPOINT_URL_LENGTH = 2048;

export interface EndpointUrlPolicy {
  /** Dev only. Production config refuses this. */
  allowHttp: boolean;
  /** Dev only (e.g. docker-compose mock-receiver). Production config refuses this. */
  allowPrivateNetworks: boolean;
}

export type EndpointUrlRejection =
  | "too_long"
  | "invalid_url"
  | "unsupported_scheme"
  | "credentials_not_allowed"
  | "blocked_host"
  | "blocked_address";

export type EndpointUrlCheck =
  | { ok: true; href: string; hostname: string; isIpLiteral: boolean }
  | { ok: false; reason: EndpointUrlRejection };

const fail = (reason: EndpointUrlRejection): EndpointUrlCheck => ({ ok: false, reason });

/**
 * Syntax and literal-address checks. The WHATWG URL parser normalizes decimal, hex,
 * and octal IPv4 encodings (e.g. 2130706433 -> 127.0.0.1), so they are caught here.
 * DNS resolution is a separate, I/O step in the API layer.
 */
export function checkEndpointUrl(raw: string, policy: EndpointUrlPolicy): EndpointUrlCheck {
  if (raw.length > MAX_ENDPOINT_URL_LENGTH) return fail("too_long");

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return fail("invalid_url");
  }

  const schemeOk = url.protocol === "https:" || (policy.allowHttp && url.protocol === "http:");
  if (!schemeOk) return fail("unsupported_scheme");
  if (url.username !== "" || url.password !== "") return fail("credentials_not_allowed");

  const hostname = url.hostname.replace(/^\[(.*)\]$/, "$1"); // strip IPv6 brackets
  const literal = isIpLiteral(hostname);

  if (!policy.allowPrivateNetworks) {
    if (isBlockedHostname(hostname)) return fail("blocked_host");
    if (literal && !isPublicIp(hostname)) return fail("blocked_address");
  }

  return { ok: true, href: url.href, hostname, isIpLiteral: literal };
}
