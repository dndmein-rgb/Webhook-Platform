import { describe, expect, it, vi } from "vitest";
import { pruneOnce } from "../../src/maintenance/retention";

describe("pruneOnce", () => {
  it("stops looping when a batch is smaller than the batch size", async () => {
    const exec = vi.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(0);
    const db = { $executeRaw: exec };
    const r = await pruneOnce({
      db: db as never,
      logger: { info: vi.fn() } as never,
      now: () => new Date("2026-01-01"),
      attemptDays: 30,
      outboxDays: 7,
      batchSize: 1000,
    });
    expect(r).toEqual({ attempts: 3, outbox: 0 });
    expect(exec).toHaveBeenCalledTimes(2);
  });

  it("keeps looping while batches are full", async () => {
    const exec = vi
      .fn()
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    const db = { $executeRaw: exec };
    const r = await pruneOnce({
      db: db as never,
      logger: { info: vi.fn() } as never,
      now: () => new Date("2026-01-01"),
      attemptDays: 30,
      outboxDays: 7,
      batchSize: 2,
    });
    expect(r.attempts).toBe(5);
  });
});
