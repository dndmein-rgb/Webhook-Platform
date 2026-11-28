import { pino, type DestinationStream, type Logger, type LoggerOptions as PinoOptions } from "pino";
import { getContext } from "./context";

export interface CreateLoggerOptions {
  service: string;
  level: string;
  /**
   * Human-readable output. Requires pino-pretty to be installed.
   * Off by default; enable only for local terminal use outside containers.
   */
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
    // Every log line inside a request or job carries its context.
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

  // Only use the transport when explicitly requested and no custom destination is given.
  // Containers never set this, so they always emit JSON.
  if (opts.pretty === true && opts.destination === undefined) {
    options.transport = {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:standard" },
    };
  }

  return pino(options, opts.destination);
}
