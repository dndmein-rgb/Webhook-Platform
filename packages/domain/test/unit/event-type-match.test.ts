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
  it("a wildcard prefix never matches its bare parent or an empty suffix", () => {
    expect(matchesEventType("a.*", "a.")).toBe(false);
    expect(matchesEventType("a.*", "a")).toBe(false);
  });
});

it("matches a bare wildcard pattern and a nested wildcard", () => {
  expect(matchesEventType("*", "")).toBe(true);
  expect(matchesEventType("a.b.*", "a.b.c.d")).toBe(true);
});
