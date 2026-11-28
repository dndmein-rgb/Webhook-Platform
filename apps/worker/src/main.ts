import { createServer, type Server } from "node:http";
import { parseArgs } from "node:util";
import {
  createLogger,
  createMetrics,
  initTracing,
  type Logger,
  type Metrics,
} from "@whk/observability";
import { loadEnv } from "./config/env";
import { ROLE_STARTERS } from "./roles";
import { parseRoles } from "./roles/parse-roles";

function fatal(error: unknown): never {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

/** One scrape endpoint per process. Every role writes to the same registry. */
function startMetricsServer(metrics: Metrics, port: number, logger: Logger): Server {
  const server = createServer((req, res) => {
    if (req.url !== "/metrics") {
      res.statusCode = 404;
      res.end();
      return;
    }
    metrics.registry
      .metrics()
      .then((text) => {
        res.setHeader("content-type", metrics.registry.contentType);
        res.end(text);
      })
      .catch((err: unknown) => {
        logger.error({ err }, "failed to collect metrics");
        res.statusCode = 500;
        res.end("Failed to collect metrics");
      });
  });
  server.listen(port, () => {
    logger.info({ port }, "metrics listening");
  });
  return server;
}

async function main(): Promise<void> {
  const env = loadEnv();
  const { values } = parseArgs({ options: { role: { type: "string" } }, strict: true });
  const roles = parseRoles(values.role ?? process.env.WORKER_ROLE);

  const logger = createLogger({
    service: "worker",
    level: env.LOG_LEVEL,
    pretty: process.env.LOG_PRETTY === "true",
  });

  // Tracing before any role starts, so every span the processor creates is exported.
  const tracing = initTracing({ otlpEndpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT });
  const metrics = createMetrics();
  const metricsServer = startMetricsServer(metrics, env.METRICS_PORT, logger);

  logger.info({ roles }, "worker starting");

  process.on("unhandledRejection", (reason) => {
    logger.fatal({ err: reason }, "unhandled rejection");
    process.exit(1);
  });

  const handles = await Promise.all(
    roles.map((name) =>
      ROLE_STARTERS[name]({ logger: logger.child({ role: name }), env, metrics }),
    ),
  );

  let stopping = false;
  const shutdown = (signal: string): void => {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, "shutting down");

    const force = setTimeout(() => {
      logger.error("shutdown timed out, forcing exit");
      process.exit(1);
    }, env.SHUTDOWN_TIMEOUT_MS);
    force.unref();

    void (async () => {
      await Promise.allSettled(handles.map((h) => h.stop()));
      metricsServer.close();
      await tracing.shutdown(); // flush the last spans before exit
      logger.info("worker stopped");
      process.exit(0);
    })();
  };

  process.on("SIGINT", () => {
    shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    shutdown("SIGTERM");
  });
}

main().catch(fatal);
