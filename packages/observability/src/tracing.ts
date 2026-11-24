import { context, propagation, trace, type Span, type SpanKind } from "@opentelemetry/api";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { runWithContext, getContext } from "./context";

export interface TracingOptions {
  serviceName: string;
  /** Empty = no exporter; spans still exist so trace ids reach logs. */
  otlpEndpoint?: string | undefined;
}

export function initTracing(opts: TracingOptions): NodeTracerProvider {
  const spanProcessors = opts.otlpEndpoint
    ? [new BatchSpanProcessor(new OTLPTraceExporter({ url: opts.otlpEndpoint }))]
    : [];

  const provider = new NodeTracerProvider({
    spanProcessors,
  });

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
