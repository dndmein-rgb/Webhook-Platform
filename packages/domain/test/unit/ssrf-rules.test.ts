import { describe, expect, it } from "vitest";
import { isBlockedHostname, isIpLiteral, isPublicIp, parseIPv6 } from "../../src/index";

describe("isPublicIp", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "198.18.0.1",
    "198.19.0.1",
    "198.51.100.7",
    "203.0.113.9",
    "192.0.2.1",
    "192.0.0.1",
  ])("blocks private/reserved IPv4 %s", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });

  it.each([
    "8.8.8.8",
    "1.1.1.1",
    "172.32.0.1",
    "100.63.0.1",
    "100.128.0.1",
    "192.0.1.1",
    "198.17.0.1",
  ])("allows IPv4 outside the configured blocked ranges %s", (ip) => {
    expect(isPublicIp(ip)).toBe(true);
  });

  it.each(["001.002.003.004", "08.8.8.8", "192.168.001.001"])(
    "rejects noncanonical IPv4 %s",
    (ip) => {
      expect(isPublicIp(ip)).toBe(false);
    },
  );

  it.each([
    "::",
    "::1",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "ff02::1",
    "2001:db8::1",
    "2002::1",
    "2001::1",
    "64:ff9b::808:808",
    "::ffff:127.0.0.1",
    "::ffff:8.8.8.8",
    "::ffff:7f00:1",
  ])("blocks non-global IPv6 %s", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });

  it.each(["2606:4700:4700::1111", "2001:4860:4860::8888", "2001:4860:4860:0:0:0:0:8888"])(
    "allows global IPv6 %s",
    (ip) => {
      expect(isPublicIp(ip)).toBe(true);
    },
  );

  it.each([
    "not-an-ip",
    "1.2.3",
    "256.1.1.1",
    "1::2::3",
    ":::",
    "1:2:3:4:5:6:7:8:9",
    "1.2.3.4:5",
    "1:2:3:4:5:6:7",
    "1:2:3:4:5:6:7:8::",
    "2001:db8::192.0.2.999",
    "2001:db8::192.0.2",
  ])("fails closed on unparseable address %s", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });

  it("rejects IPv6 addresses with zone identifiers", () => {
    expect(isPublicIp("fe80::1%eth0")).toBe(false);
    expect(isPublicIp("2001:4860::1%eth0")).toBe(false);
  });
});

describe("parseIPv6", () => {
  it("parses compressed IPv6", () => {
    expect(parseIPv6("1:2:3:4:5:6:7::")).toEqual([1, 2, 3, 4, 5, 6, 7, 0]);
  });

  it("parses a full uncompressed IPv6 address", () => {
    expect(parseIPv6("1:2:3:4:5:6:7:8")).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("parses IPv6 addresses containing embedded IPv4", () => {
    expect(parseIPv6("::ffff:192.0.2.1")).toEqual([0, 0, 0, 0, 0, 0xffff, 0xc000, 0x0201]);
  });

  it("rejects IPv6 addresses containing zone identifiers", () => {
    expect(parseIPv6("fe80::1%eth0")).toBeNull();
    expect(parseIPv6("2001:4860::1%eth0")).toBeNull();
  });

  it.each([
    "1.2.3.4",
    "2001:db8::192.0.2.999",
    "2001:db8::192.0.2",
    "2001:db8::192.000.2.1",
    "1:2:3:4:5:6:7:8::",
    "1:2:3:4:5:6:7",
    "1::2::3",
    "gggg::1",
    ":::",
  ])("rejects malformed IPv6 input %s", (ip) => {
    expect(parseIPv6(ip)).toBeNull();
  });
});

describe("isIpLiteral", () => {
  it("recognizes IPv4 literals", () => {
    expect(isIpLiteral("8.8.8.8")).toBe(true);
  });

  it("recognizes IPv6 literals", () => {
    expect(isIpLiteral("2001:4860:4860::8888")).toBe(true);
  });

  it("rejects hostnames and malformed addresses", () => {
    expect(isIpLiteral("hooks.example.com")).toBe(false);
    expect(isIpLiteral("999.1.1.1")).toBe(false);
    expect(isIpLiteral("001.002.003.004")).toBe(false);
    expect(isIpLiteral("fe80::1%eth0")).toBe(false);
  });
});

describe("isBlockedHostname", () => {
  it.each([
    "localhost",
    "LOCALHOST.",
    "api.localhost",
    "printer.local",
    "db.internal",
    "metadata",
    "metadata.google.internal",
    "cache.localdomain",
  ])("blocks %s", (hostname) => {
    expect(isBlockedHostname(hostname)).toBe(true);
  });

  it("allows ordinary hostnames", () => {
    expect(isBlockedHostname("hooks.example.com")).toBe(false);
  });
});
