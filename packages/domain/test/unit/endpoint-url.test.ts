import { describe, expect, it } from "vitest";
import { checkEndpointUrl, MAX_ENDPOINT_URL_LENGTH } from "../../src/index";

const strict = { allowHttp: false, allowPrivateNetworks: false };
const dev = { allowHttp: true, allowPrivateNetworks: true };

describe("checkEndpointUrl (strict)", () => {
  it("accepts a public https URL", () => {
    const r = checkEndpointUrl("https://hooks.example.com/in", strict);
    expect(r).toMatchObject({ ok: true, hostname: "hooks.example.com", isIpLiteral: false });
  });

  it("accepts a public IP literal", () => {
    expect(checkEndpointUrl("https://8.8.8.8/hook", strict)).toMatchObject({
      ok: true,
      isIpLiteral: true,
    });
  });

  it.each([
    ["http://example.com/", "unsupported_scheme"],
    ["ftp://example.com/", "unsupported_scheme"],
    ["https://user:pw@example.com/", "credentials_not_allowed"],
    ["https://localhost/x", "blocked_host"],
    ["https://api.internal/x", "blocked_host"],
    ["https://127.0.0.1/", "blocked_address"],
    ["https://[::1]/", "blocked_address"],
    ["https://[::ffff:127.0.0.1]/", "blocked_address"],
    ["https://2130706433/", "blocked_address"], // decimal -> 127.0.0.1
    ["https://0x7f.0.0.1/", "blocked_address"], // hex -> 127.0.0.1
    ["https://169.254.169.254/latest", "blocked_address"],
    ["not a url", "invalid_url"],
  ] as const)("rejects %s as %s", (raw, reason) => {
    expect(checkEndpointUrl(raw, strict)).toEqual({ ok: false, reason });
  });

  it("rejects URLs over the length cap", () => {
    const raw = `https://a.com/${"a".repeat(MAX_ENDPOINT_URL_LENGTH)}`;
    expect(checkEndpointUrl(raw, strict)).toEqual({ ok: false, reason: "too_long" });
  });
});

describe("checkEndpointUrl (dev policy)", () => {
  it("allows http and private addresses when explicitly enabled", () => {
    expect(checkEndpointUrl("http://mock-receiver:4000/hook", dev)).toMatchObject({ ok: true });
    expect(checkEndpointUrl("http://127.0.0.1:4000/hook", dev)).toMatchObject({ ok: true });
  });

  it("still rejects credentials and bad schemes", () => {
    expect(checkEndpointUrl("ftp://x", dev)).toEqual({ ok: false, reason: "unsupported_scheme" });
    expect(checkEndpointUrl("http://a:b@x", dev)).toEqual({
      ok: false,
      reason: "credentials_not_allowed",
    });
  });
});

it("accepts a hostname that merely contains a blocked word", () => {
  expect(checkEndpointUrl("https://localhost.example.com/x", strict)).toMatchObject({ ok: true });
});

it("rejects a URL with only a username", () => {
  expect(checkEndpointUrl("https://user@example.com/", strict)).toEqual({
    ok: false,
    reason: "credentials_not_allowed",
  });
});
