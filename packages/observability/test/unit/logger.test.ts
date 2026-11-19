import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createLogger, runWithContext } from "../../src";

function capture(): { lines: string[]; stream: Writable } {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { lines, stream };
}

function parse(line: string | undefined): Record<string, unknown> {
  return JSON.parse(line ?? "{}") as Record<string, unknown>;
}

describe("createLogger", () => {
  it("adds the service name and the ambient request id", () => {
    const { lines, stream } = capture();
    const logger = createLogger({ service: "test", level: "info", destination: stream });

    runWithContext({ requestId: "req-12345678" }, () => {
      logger.info("hello");
    });

    const entry = parse(lines[0]);
    expect(entry.service).toBe("test");
    expect(entry.requestId).toBe("req-12345678");
  });

  it("omits requestId outside a context", () => {
    const { lines, stream } = capture();
    createLogger({ service: "test", level: "info", destination: stream }).info("no ctx");
    expect(parse(lines[0])).not.toHaveProperty("requestId");
  });

  it("redacts secrets", () => {
    const { lines, stream } = capture();
    createLogger({ service: "test", level: "info", destination: stream }).info(
      { user: { password: "hunter2" } },
      "login",
    );
    expect(lines[0]).not.toContain("hunter2");
    expect(lines[0]).toContain("[REDACTED]");
  });
});
