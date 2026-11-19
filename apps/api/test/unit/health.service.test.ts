import { describe, expect, it } from "vitest";
import { createHealthService } from "../../src/modules/health/health.service";

describe("health service", () => {
  it("is ready with no checks registered", async () => {
    expect(await createHealthService([]).ready()).toEqual({ ok: true, checks: {} });
  });

  it("reports a failing check", async () => {
    const service = createHealthService([
      { name: "good", check: () => Promise.resolve() },
      { name: "bad", check: () => Promise.reject(new Error("down")) },
    ]);
    expect(await service.ready()).toEqual({ ok: false, checks: { good: "ok", bad: "fail" } });
  });

  it("treats a hanging check as failed after the timeout", async () => {
    const service = createHealthService(
      [{ name: "slow", check: () => new Promise<void>(() => undefined) }],
      10,
    );
    expect((await service.ready()).checks).toEqual({ slow: "fail" });
  });
});
