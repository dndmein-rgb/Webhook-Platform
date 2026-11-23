import { describe, expect, it, vi } from "vitest";
import { reapExpiredLeases } from "../../src/maintenance/reaper";

describe("reapExpiredLeases", () => {
  it("returns the number of rows reset and logs a warning", async () => {
    const warn = vi.fn();
    const db = { $executeRaw: vi.fn(() => Promise.resolve(3)) };
    const n = await reapExpiredLeases({
      db: db as never,
      logger: { warn } as never,
      now: () => new Date(),
    });
    expect(n).toBe(3);
    expect(warn).toHaveBeenCalledWith({ count: 3 }, "reaped expired in_flight deliveries");
  });

  it("logs nothing when there is nothing to reap", async () => {
    const warn = vi.fn();
    const db = { $executeRaw: vi.fn(() => Promise.resolve(0)) };
    await reapExpiredLeases({ db: db as never, logger: { warn } as never, now: () => new Date() });
    expect(warn).not.toHaveBeenCalled();
  });
});
