import { describe, expect, it } from "vitest";
import { assertNever } from "../../src";

describe("assertNever", () => {
  it("throws with the offending value", () => {
    expect(() => assertNever("boom" as never)).toThrow('Unexpected value: "boom"');
  });

  it("uses a custom message when given", () => {
    expect(() => assertNever("x" as never, "custom")).toThrow("custom");
  });
});
