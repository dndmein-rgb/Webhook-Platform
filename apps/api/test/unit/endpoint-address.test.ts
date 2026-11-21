import { describe, expect, it, vi } from "vitest";
import { assertHostResolvesPublicly } from "../../src/modules/endpoints/endpoint-address";

const reject = {
  status: 422,
  code: "endpoint_url_rejected",
};

const resolver = (addresses: readonly string[]) => () => Promise.resolve(addresses);

describe("assertHostResolvesPublicly", () => {
  it("passes when every resolved address is public", async () => {
    await expect(
      assertHostResolvesPublicly("hooks.example.com", resolver(["93.184.216.34"])),
    ).resolves.toBeUndefined();
  });

  it("rejects a hostname that resolves to a private address", async () => {
    await expect(
      assertHostResolvesPublicly("evil.example.com", resolver(["10.0.0.5"])),
    ).rejects.toMatchObject(reject);
  });

  it("rejects when any one of several addresses is private", async () => {
    await expect(
      assertHostResolvesPublicly("mixed.example.com", resolver(["93.184.216.34", "127.0.0.1"])),
    ).rejects.toMatchObject(reject);
  });

  it("rejects an empty DNS answer", async () => {
    await expect(assertHostResolvesPublicly("nx.example.com", resolver([]))).rejects.toMatchObject(
      reject,
    );
  });

  it("rejects when DNS resolution times out", async () => {
    const slowResolver = () => {
      return new Promise<readonly string[]>((resolve) => {
        setTimeout(() => {
          resolve([]);
        }, 100);
      });
    };

    await expect(
      assertHostResolvesPublicly("slow.example.com", slowResolver, 10),
    ).rejects.toMatchObject(reject);
  });

  it("skips DNS resolution for public IP literals", async () => {
    const resolve = vi.fn(resolver(["93.184.216.34"]));

    await expect(assertHostResolvesPublicly("8.8.8.8", resolve)).resolves.toBeUndefined();

    expect(resolve).not.toHaveBeenCalled();
  });
});
