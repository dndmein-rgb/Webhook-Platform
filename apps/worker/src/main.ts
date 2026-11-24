import { parseArgs } from "node:util";
import { createLogger, createMetrics } from "@whk/observability";
import { loadEnv } from "./config/env";
import { ROLE_STARTERS } from "./roles";
import { parseRoles } from "./roles/parse-roles";

function fatal(error: unknown): never {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

async function main(): Promise<void> {
  const env = loadEnv();
  const { values } = parseArgs({ options: { role: { type: "string" } }, strict: true });
  const roles = parseRoles(values.role ?? process.env.WORKER_ROLE);

  const logger = createLogger({
    service: "worker",
    level: env.LOG_LEVEL,
    pretty: env.NODE_ENV === "development",
  });
  logger.info({ roles }, "worker starting");

  process.on("unhandledRejection", (reason) => {
    logger.fatal({ err: reason }, "unhandled rejection");
    process.exit(1);
  });
  const metrics = createMetrics();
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

    void Promise.allSettled(handles.map((h) => h.stop())).then(() => {
      logger.info("worker stopped");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => {
    shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    shutdown("SIGTERM");
  });
}

main().catch(fatal);
