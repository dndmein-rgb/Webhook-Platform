import { describe, expect, it } from "vitest";
import { parseRoles } from "../../src/roles/parse-roles";

describe("parseRoles", () => {
  it("defaults to all roles", () => {
    expect(parseRoles(undefined)).toEqual(["fanout", "delivery", "maintenance"]);
  });

  it("parses a single role", () => {
    expect(parseRoles("delivery")).toEqual(["delivery"]);
  });

  it("parses a comma list and de-duplicates", () => {
    expect(parseRoles("fanout, delivery,fanout")).toEqual(["fanout", "delivery"]);
  });

  it("rejects unknown roles", () => {
    expect(() => parseRoles("reaper")).toThrow(/Unknown role "reaper"/);
  });

  it("rejects an empty value", () => {
    expect(() => parseRoles("")).toThrow(/must not be empty/);
  });
});
