import { describe, expect, it } from "vitest";
import { hashPayload } from "../../src/index";

describe("hashPayload", () => {
  it("ignores key order", () => {
    expect(hashPayload({ a: 1, b: { y: 2, x: 1 } })).toBe(hashPayload({ b: { x: 1, y: 2 }, a: 1 }));
  });

  it("detects a changed value", () => {
    expect(hashPayload({ a: 1 })).not.toBe(hashPayload({ a: 2 }));
  });
});
