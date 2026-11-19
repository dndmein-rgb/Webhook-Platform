export interface AppErrorOptions extends ErrorOptions {
  /** Safe-to-expose structured info (e.g. validation issues). Only sent for 4xx. */
  details?: unknown;
}

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  declare readonly details?: unknown;

  constructor(status: number, code: string, message: string, options?: AppErrorOptions) {
    super(message, options);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    if (options?.details !== undefined) {
      this.details = options.details;
    }
  }
}

/** 401: missing or invalid credentials. Keep the message generic. */
export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required", options?: AppErrorOptions) {
    super(401, "unauthorized", message, options);
    this.name = "UnauthorizedError";
  }
}

/** 403: authenticated, but not allowed (e.g. API key missing a scope). */
export class ForbiddenError extends AppError {
  constructor(
    message = "You do not have permission to perform this action",
    options?: AppErrorOptions,
  ) {
    super(403, "forbidden", message, options);
    this.name = "ForbiddenError";
  }
}

/** 404: missing, and also "exists but isn't yours" (tenancy: never reveal which). */
export class NotFoundError extends AppError {
  constructor(message = "Resource not found", options?: AppErrorOptions) {
    super(404, "not_found", message, options);
    this.name = "NotFoundError";
  }
}

/** 409: state conflict (unique violation, concurrent update). */
export class ConflictError extends AppError {
  constructor(message = "Resource conflict", options?: AppErrorOptions) {
    super(409, "conflict", message, options);
    this.name = "ConflictError";
  }
}

export interface ValidationIssue {
  path: string;
  message: string;
}

/** 400: request failed schema validation. Carries per-field issues. */
export class ValidationError extends AppError {
  constructor(issues: readonly ValidationIssue[], message = "Request validation failed") {
    super(400, "validation_error", message, { details: issues });
    this.name = "ValidationError";
  }
}
