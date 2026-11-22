import { describe, expect, it } from "vitest";
import { endpointWantsEvent, matchesEventType } from "../../src/index";

describe("matchesEventType", () => {
  it.each([
    ["*", "order.created", true],
    ["order.created", "order.created", true],
    ["order.created", "order.deleted", false],
    ["order.*", "order.created", true],
    ["order.*", "order.line.added", true],
    ["order.*", "order", false],
    ["order.*", "orders.created", false],
  ])("pattern %s vs %s -> %s", (pattern, type, expected) => {
    expect(matchesEventType(pattern, type)).toBe(expected);
  });

  it("any matching pattern is enough", () => {
    expect(endpointWantsEvent(["billing.*", "order.created"], "order.created")).toBe(true);
    expect(endpointWantsEvent(["billing.*"], "order.created")).toBe(false);
  });
});
