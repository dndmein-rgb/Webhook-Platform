import { randomUUID } from "node:crypto";
import type { Request, RequestHandler } from "express";
import {
  context,
  propagation,
  runWithContext,
  SpanKind,
  SpanStatusCode,
  trace,
  tracer,
  type Logger,
  type Metrics,
} from "@whk/observability";

// Accept a caller-supplied id only if it is boring: it ends up in logs and headers.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

// Path segments that look like generated IDs (cuid, uuid). Replaced to keep label cardinality bounded.
const ID_SEGMENT = /\/[A-Za-z0-9_-]{20,}(?=\/|$)/g;

/** Route template for metric labels and span names. Unmatched requests share one label. */
function routeTemplate(req: Request): string {
  const matched = (req as { route?: { path?: unknown } }).route?.path;
  if (typeof matched !== "string") return "unmatched";
  return `${req.baseUrl}${matched}`.replace(ID_SEGMENT, "/:id");
}

export function requestContext(logger: Logger, metrics: Metrics): RequestHandler {
  return (req, res, next) => {
    const incoming = req.header("x-request-id");
    const requestId =
      incoming !== undefined && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
    res.setHeader("x-request-id", requestId);

    // Continue an upstream trace if the caller sent a W3C traceparent header.
    const parent = propagation.extract(context.active(), req.headers);
    const span = tracer.startSpan(
      "HTTP request",
      { kind: SpanKind.SERVER, attributes: { "http.request.method": req.method } },
      parent,
    );
    const traceId = span.spanContext().traceId;
    const activeContext = trace.setSpan(parent, span);
    const startedAt = process.hrtime.bigint();

    res.on("finish", () => {
      const route = routeTemplate(req);
      const durationSeconds = Number(process.hrtime.bigint() - startedAt) / 1e9;

      metrics.httpRequestDuration.observe(
        { method: req.method, route, status: String(res.statusCode) },
        durationSeconds,
      );

      span.updateName(`${req.method} ${route}`);
      span.setAttributes({
        "http.route": route,
        "http.response.status_code": res.statusCode,
      });
      if (res.statusCode >= 500) span.setStatus({ code: SpanStatusCode.ERROR });
      span.end();

      // Event emitters don't carry AsyncLocalStorage, so re-enter the context for this line.
      runWithContext({ requestId, traceId }, () => {
        logger.info(
          {
            method: req.method,
            path: req.path,
            status: res.statusCode,
            durationMs: durationSeconds * 1000,
          },
          "request completed",
        );
      });
    });

    // The active span must wrap next() so ingest's captureTraceContext() sees it.
    context.with(activeContext, () => {
      runWithContext({ requestId, traceId }, () => {
        next();
      });
    });
  };
}
