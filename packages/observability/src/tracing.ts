import { context, propagation, trace, type SpanKind, type Span } from "@opentelemetry/api";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { runWithContext, getContext } from "./context";

export { context, propagation, trace, SpanKind, SpanStatusCode } from "@opentelemetry/api";

export interface TracingOptions {
  /** OTLP/HTTP base URL, e.g. http://localhost:4318. Empty = spans are created but not exported. */
  otlpEndpoint?: string | undefined;
}

/** The OTLP/HTTP exporter does not append the signal path; a base URL must get /v1/traces. */
export function otlpTracesUrl(base: string): string {
  const trimmed = base.replace(/\/+$/, "");
  return trimmed.endsWith("/v1/traces") ? trimmed : `${trimmed}/v1/traces`;
}

/**
 * Registers the global tracer provider. Call once per process, before any work starts.
 * Service name comes from OTEL_SERVICE_NAME, which the SDK reads from the environment.
 */
export function initTracing(opts: TracingOptions = {}): NodeTracerProvider {
  const processors = opts.otlpEndpoint
    ? [new BatchSpanProcessor(new OTLPTraceExporter({ url: otlpTracesUrl(opts.otlpEndpoint) }))]
    : [];

  const provider = new NodeTracerProvider({ spanProcessors: processors });
  provider.register();
  return provider;
}

export const tracer = trace.getTracer("whk");

/** Serialize the current span into a carrier stored in outbox rows or job data. */
export function captureTraceContext(): Record<string, string> {
  const carrier: Record<string, string> = {};
  propagation.inject(context.active(), carrier);
  return carrier;
}

/** Restore a parent context from a carrier and run fn inside it, with traceId in log context. */
export function withRemoteParent<T>(
  carrier: Record<string, string> | undefined,
  name: string,
  kind: SpanKind,
  fn: (span: Span) => Promise<T>,
): Promise<T> {
  const parent = propagation.extract(context.active(), carrier ?? {});
  return context.with(parent, () =>
    tracer.startActiveSpan(name, { kind }, async (span) => {
      const traceId = span.spanContext().traceId;
      const prev = getContext();
      try {
        return await runWithContext({ requestId: prev?.requestId ?? traceId, traceId }, () =>
          fn(span),
        );
      } finally {
        span.end();
      }
    }),
  );
}
