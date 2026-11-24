import { describe, expect, it } from "vitest";
import { createMetrics } from "../../src";

describe("metrics registry", () => {
  it("exposes the delivery counter in text format", async () => {
    const m = createMetrics();
    m.deliveriesTotal.inc({ outcome: "succeeded" });
    const text = await m.registry.metrics();
    expect(text).toContain('whk_deliveries_total{outcome="succeeded"} 1');
  });

  it("uses an isolated registry per call", async () => {
    const a = createMetrics();
    const b = createMetrics();
    a.dlqSize.set(5);
    expect(await b.registry.getSingleMetricAsString("whk_dlq_size")).toContain("whk_dlq_size 0");
  });
});
