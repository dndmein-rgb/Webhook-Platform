import { describe, expect, it } from "vitest";
import { hashPayload } from "../../src/index";

describe("hashPayload", () => {
  it("ignores key order", () => {
    expect(hashPayload({ a: 1, b: { y: 2, x: 1 } })).toBe(hashPayload({ b: { x: 1, y: 2 }, a: 1 }));
  });

  it("hashes arrays and nested values stably", () => {
    expect(hashPayload({ a: [1, { b: null }] })).toBe(hashPayload({ a: [1, { b: null }] }));
    expect(hashPayload([1, 2])).not.toBe(hashPayload([2, 1]));
  });

  it("detects a changed value", () => {
    expect(hashPayload({ a: 1 })).not.toBe(hashPayload({ a: 2 }));
  });
  it("serializes primitives and undefined-free values in canonical form", () => {
    expect(hashPayload("x")).toBe(hashPayload("x"));
    expect(hashPayload(null)).toBe(hashPayload(null));
    expect(hashPayload(true)).not.toBe(hashPayload(false));
  });
});

describe("canonicalJson edge cases", () => {
  it("handles an array containing an object", () => {
    expect(hashPayload([{ b: 1, a: 2 }])).toBe(hashPayload([{ a: 2, b: 1 }]));
  });

  it("handles an empty object and empty array", () => {
    expect(hashPayload({})).not.toBe(hashPayload([]));
  });
});
