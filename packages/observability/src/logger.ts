import { pino, type DestinationStream, type Logger, type LoggerOptions as PinoOptions } from "pino";
import { getContext } from "./context";

export interface CreateLoggerOptions {
  service: string;
  level: string;
  /** pino-pretty transport. Dev only: never use in the bundled/production image. */
  pretty?: boolean;
  /** Injectable for tests. */
  destination?: DestinationStream;
}

export type { Logger };

export function createLogger(opts: CreateLoggerOptions): Logger {
  const options: PinoOptions = {
    level: opts.level,
    base: { service: opts.service },
    timestamp: pino.stdTimeFunctions.isoTime,
    // Every log line inside a request/job carries its context (requestId now, traceId in Phase 7).
    mixin: () => ({ ...getContext() }),
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "*.password",
        "*.secret",
        "*.token",
        "*.apiKey",
      ],
      censor: "[REDACTED]",
    },
  };

  if (opts.pretty === true && opts.destination === undefined) {
    options.transport = {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:standard" },
    };
  }

  return pino(options, opts.destination);
}
