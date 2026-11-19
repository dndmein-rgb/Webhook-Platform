import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createLogger } from "@whk/observability";

const MODES = ["200", "500", "hang", "429", "410"] as const;
type Mode = (typeof MODES)[number];

function isMode(value: unknown): value is Mode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}

const port = Number(process.env.PORT ?? "4000");
const retryAfterSeconds = Number(process.env.RETRY_AFTER_SECONDS ?? "5");
if (!Number.isInteger(port) || !Number.isInteger(retryAfterSeconds)) {
  console.error("PORT and RETRY_AFTER_SECONDS must be integers");
  process.exit(1);
}

const logger = createLogger({
  service: "mock-receiver",
  level: process.env.LOG_LEVEL ?? "info",
  pretty: process.env.NODE_ENV !== "production",
});

interface Received {
  receivedAt: string;
  method: string;
  url: string;
  mode: Mode;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

const MAX_RECEIVED = 200;
const MAX_BODY_BYTES = 1_048_576;
const received: Received[] = [];
let defaultMode: Mode = "200";

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseMode(text: string): Mode | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && "mode" in parsed && isMode(parsed.mode)) {
      return parsed.mode;
    }
  } catch {
    // fall through
  }
  return undefined;
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const method = req.method ?? "GET";
  const path = url.pathname;

  if (method === "GET" && path === "/livez") {
    sendJson(res, 200, { status: "ok" });
    return;
  }

  if (path === "/__mode" && method === "GET") {
    sendJson(res, 200, { mode: defaultMode });
    return;
  }

  if (path === "/__mode" && method === "POST") {
    const mode = parseMode(await readBody(req));
    if (mode === undefined) {
      sendJson(res, 400, { error: `mode must be one of: ${MODES.join(", ")}` });
      return;
    }
    defaultMode = mode;
    logger.info({ mode }, "mode changed");
    sendJson(res, 200, { mode });
    return;
  }

  if (path === "/__received" && method === "GET") {
    sendJson(res, 200, { count: received.length, received });
    return;
  }

  if (path === "/__reset" && method === "POST") {
    received.length = 0;
    defaultMode = "200";
    sendJson(res, 200, { status: "reset" });
    return;
  }

  if (method === "POST" && (path === "/hook" || path.startsWith("/hook/"))) {
    const override = path.startsWith("/hook/") ? path.slice("/hook/".length) : undefined;
    const mode = isMode(override) ? override : defaultMode;
    const body = await readBody(req);

    received.push({
      receivedAt: new Date().toISOString(),
      method,
      url: req.url ?? path,
      mode,
      headers: req.headers,
      body,
    });
    if (received.length > MAX_RECEIVED) received.shift();
    logger.info({ mode, bytes: body.length }, "webhook received");

    switch (mode) {
      case "200":
        sendJson(res, 200, { ok: true });
        return;
      case "500":
        sendJson(res, 500, { error: "simulated failure" });
        return;
      case "429":
        sendJson(res, 429, { error: "slow down" }, { "retry-after": String(retryAfterSeconds) });
        return;
      case "410":
        sendJson(res, 410, { error: "gone" });
        return;
      case "hang":
        // Never respond: exercises sender timeouts and per-endpoint concurrency caps.
        return;
    }
  }

  sendJson(res, 404, { error: "not_found" });
}

const server = createServer((req, res) => {
  handle(req, res).catch((error: unknown) => {
    logger.error({ err: error }, "handler failed");
    if (res.headersSent) res.end();
    else sendJson(res, 500, { error: "internal" });
  });
});

server.listen(port, () => {
  logger.info({ port }, "mock-receiver listening");
});

function shutdown(signal: string): void {
  logger.info({ signal }, "shutting down");
  server.closeAllConnections(); // hanging requests must not block exit
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => {
  shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});
