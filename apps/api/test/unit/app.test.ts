import { describe, expect, it } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../src/lib/errors";

type Row = [label: string, error: AppError, status: number, code: string];

const rows: Row[] = [
  ["UnauthorizedError", new UnauthorizedError(), 401, "unauthorized"],
  ["ForbiddenError", new ForbiddenError(), 403, "forbidden"],
  ["NotFoundError", new NotFoundError(), 404, "not_found"],
  ["ConflictError", new ConflictError(), 409, "conflict"],
  ["ValidationError", new ValidationError([]), 400, "validation_error"],
];

describe("typed errors", () => {
  it.each(rows)("%s maps to status and code", (_label, error, status, code) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
  });

  it("ValidationError carries issues as details", () => {
    const error = new ValidationError([{ path: "email", message: "Invalid email" }]);
    expect(error.details).toEqual([{ path: "email", message: "Invalid email" }]);
  });

  it("preserves the cause", () => {
    const cause = new Error("db down");
    expect(new ConflictError("x", { cause }).cause).toBe(cause);
  });

  it("omits details when none are given", () => {
    expect(new NotFoundError()).not.toHaveProperty("details");
  });
});
