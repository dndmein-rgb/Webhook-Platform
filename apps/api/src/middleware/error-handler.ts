import type { ErrorRequestHandler, NextFunction, Request, Response } from "express";
import { getContext, type Logger } from "@whk/observability";
import { AppError, NotFoundError } from "../lib/errors.js";

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError("Route not found"));
}

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const appError = err instanceof AppError ? err : undefined;
    const status = appError?.status ?? 500;

    if (status >= 500) {
      logger.error({ err }, "unhandled error");
    }

    res.status(status).json({
      error: {
        code: appError?.code ?? "internal_error",
        // Never leak internals of unexpected errors.
        message: appError?.message ?? "Internal server error",
        // Details are only ever exposed for client errors, never for 5xx.
        ...(status < 500 && appError?.details !== undefined ? { details: appError.details } : {}),
        requestId: getContext()?.requestId,
      },
    });
  };
}
