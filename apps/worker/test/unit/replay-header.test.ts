import { describe, expect, it } from "vitest";
import { signPayload } from "@whk/domain";

describe("replay marker", () => {
  it("signature headers are present alongside the replay marker", () => {
    const h = {
      ...signPayload({ messageId: "d1", timestampSeconds: 1, body: "{}", secrets: ["whsec_AAAA"] }),
      "x-webhook-replay": "true",
    };
    expect(h["x-webhook-replay"]).toBe("true");
    expect(h["webhook-id"]).toBe("d1");
  });
});
