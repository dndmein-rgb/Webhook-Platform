import { createLogger } from "@whk/observability";
import { createApp } from "./app";
import { loadEnv, type Env } from "./config/env";

function loadEnvOrExit(): Env {
  try {
    return loadEnv();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

const env = loadEnvOrExit();
const logger = createLogger({
  service: "api",
  level: env.LOG_LEVEL,
  pretty: env.NODE_ENV === "development",
});

const app = createApp({ logger });
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "api listening");
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;

  shuttingDown = true;
  logger.info({ signal }, "shutting down");

  const force = setTimeout(() => {
    logger.fatal("shutdown timed out, forcing exit");
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);

  force.unref();

  server.close((error?: Error) => {
    if (error) {
      logger.error({ err: error }, "error while closing server");
      process.exitCode = 1;
      return;
    }

    clearTimeout(force);
    logger.info("api stopped");
  });

  server.closeIdleConnections();
}

process.on("SIGINT", () => {
  shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandled rejection");
  process.exit(1);
});
