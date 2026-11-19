import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { runWithContext, type Logger } from "@whk/observability";

// Accept a caller-supplied id only if it is boring: it ends up in logs and headers.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

export function requestContext(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const incoming = req.header("x-request-id");
    const requestId =
      incoming !== undefined && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();

    res.setHeader("x-request-id", requestId);
    const startedAt = process.hrtime.bigint();

    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      // Event emitters don't carry AsyncLocalStorage, so re-enter the context for this line.
      runWithContext({ requestId }, () => {
        logger.info(
          { method: req.method, path: req.path, status: res.statusCode, durationMs },
          "request completed",
        );
      });
    });

    runWithContext({ requestId }, () => {
      next();
    });
  };
}
