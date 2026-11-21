/**
 * Pure address classification. No I/O.
 *
 * IPv6 uses a default-deny policy outside global unicast.
 * IPv4 uses an explicit deny list.
 * Invalid or unsupported addresses fail closed.
 */

type IPv4Groups = [number, number, number, number];

type IPv6Groups = [number, number, number, number, number, number, number, number];

const BLOCKED_HOSTNAMES = new Set(["localhost", "metadata", "metadata.google.internal"]);

const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".localdomain"];

export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");

  return BLOCKED_HOSTNAMES.has(h) || BLOCKED_SUFFIXES.some((suffix) => h.endsWith(suffix));
}

/**
 * Parses a canonical dotted-decimal IPv4 address.
 *
 * Rejects:
 * - Missing or extra octets
 * - Non-numeric octets
 * - Octets outside 0-255
 * - Leading-zero octets
 */
export function parseIPv4(input: string): IPv4Groups | null {
  const parts = input.split(".");

  if (parts.length !== 4) return null;

  const octets: number[] = [];

  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(part)) {
      return null;
    }

    const n = Number(part);

    if (n > 255) return null;

    octets.push(n);
  }

  return octets as IPv4Groups;
}

/**
 * Returns eight 16-bit groups, or null.
 *
 * Handles:
 * - Full IPv6 addresses
 * - Compressed IPv6 addresses using "::"
 * - Embedded IPv4 addresses
 *
 * Rejects zone identifiers because they are not appropriate
 * for endpoint URL validation.
 */
export function parseIPv6(input: string): IPv6Groups | null {
  let s = input.toLowerCase();

  // Zone identifiers must not be silently stripped.
  if (s.includes("%")) return null;

  // Convert an embedded IPv4 address into two IPv6 groups.
  if (s.includes(".")) {
    const idx = s.lastIndexOf(":");

    if (idx === -1) return null;

    const v4 = parseIPv4(s.slice(idx + 1));

    if (!v4) return null;

    const hi = (v4[0] << 8) | v4[1];
    const lo = (v4[2] << 8) | v4[3];

    s = `${s.slice(0, idx + 1)}${hi.toString(16)}:${lo.toString(16)}`;
  }

  const halves = s.split("::");

  // More than one compression marker is invalid.
  if (halves.length > 2) return null;

  const parseGroups = (part: string): number[] | null => {
    if (part === "") return [];

    const out: number[] = [];

    for (const group of part.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(group)) {
        return null;
      }

      out.push(parseInt(group, 16));
    }

    return out;
  };

  const headPart = halves[0];

  if (headPart === undefined) return null;

  const head = parseGroups(headPart);
  if (!head) return null;

  // Without "::", exactly eight groups are required.
  if (halves.length === 1) {
    if (head.length !== 8) return null;

    return head as IPv6Groups;
  }

  const tailPart = halves[1];

  if (tailPart === undefined) return null;

  const tail = parseGroups(tailPart);

  if (!tail) return null;

  // "::" must replace at least one group.
  const fill = 8 - head.length - tail.length;

  if (fill < 1) return null;

  return [...head, ...new Array<number>(fill).fill(0), ...tail] as IPv6Groups;
}

/**
 * Checks whether an IPv4 address falls outside the blocked ranges.
 */
function isPublicIPv4([a, b, c]: IPv4Groups): boolean {
  // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 0 || a === 10 || a === 127) return false;

  // Carrier-grade NAT: 100.64.0.0/10
  if (a === 100 && b >= 64 && b <= 127) return false;

  // Link-local and cloud metadata: 169.254.0.0/16
  if (a === 169 && b === 254) return false;

  // Private: 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return false;

  // IETF special-purpose and TEST-NET-1.
  if (a === 192 && b === 0 && (c === 0 || c === 2)) {
    return false;
  }

  // Private: 192.168.0.0/16
  if (a === 192 && b === 168) return false;

  // Benchmarking: 198.18.0.0/15
  if (a === 198 && (b === 18 || b === 19)) return false;

  // TEST-NET-2: 198.51.100.0/24
  if (a === 198 && b === 51 && c === 100) return false;

  // TEST-NET-3: 203.0.113.0/24
  if (a === 203 && b === 0 && c === 113) return false;

  // Multicast, reserved, and broadcast.
  if (a >= 224) return false;

  return true;
}

/**
 * Only global unicast IPv6 addresses in 2000::/3 are considered.
 *
 * Explicitly blocks:
 * - Documentation: 2001:db8::/32
 * - Teredo: 2001::/32
 * - 6to4: 2002::/16
 *
 * Other non-global ranges are rejected by the 2000::/3 check.
 */
function isPublicIPv6(g: IPv6Groups): boolean {
  const first = g[0];

  // Only 2000::/3.
  if ((first & 0xe000) !== 0x2000) return false;

  // Documentation: 2001:db8::/32
  if (first === 0x2001 && g[1] === 0x0db8) return false;

  // Teredo: 2001::/32
  if (first === 0x2001 && g[1] === 0x0000) return false;

  // 6to4: 2002::/16
  if (first === 0x2002) return false;

  return true;
}

export function isIpLiteral(hostname: string): boolean {
  return parseIPv4(hostname) !== null || parseIPv6(hostname) !== null;
}

/**
 * Fails closed: anything that is not a parseable address
 * outside the configured blocked ranges is rejected.
 */
export function isPublicIp(ip: string): boolean {
  const v4 = parseIPv4(ip);

  if (v4 !== null) {
    return isPublicIPv4(v4);
  }

  const v6 = parseIPv6(ip);

  if (v6 !== null) {
    return isPublicIPv6(v6);
  }

  return false;
}
