/**
 * Origin shown in integration code.
 * - VITE_API_URL wins when set (production builds).
 * - In dev we show the API's published port, since the Vite proxy is not visible to the user's app.
 * - Otherwise a clearly labeled placeholder.
 */
export const API_ORIGIN: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ??
  (import.meta.env.DEV ? "http://localhost:3000" : "https://your-platform.example.com");

const lines = (...l: string[]) => l.join("\n");

export function sendSnippet(lang: "typescript" | "python", projectId: string): string {
  if (lang === "python") {
    return lines(
      "import json",
      "import os",
      "import urllib.request",
      "",
      `PROJECT_ID = "${projectId}"`,
      `API = "${API_ORIGIN}"`,
      'API_KEY = os.environ["WEBHOOK_API_KEY"]  # whk_live_...',
      "",
      "def send_order_created(order_id: str, total: int) -> dict:",
      '    body = json.dumps({"type": "order.created", "payload": {"orderId": order_id, "total": total}}).encode()',
      "    req = urllib.request.Request(",
      '        f"{API}/v1/projects/{PROJECT_ID}/events",',
      "        data=body,",
      '        method="POST",',
      "        headers={",
      '            "authorization": f"Bearer {API_KEY}",',
      '            "content-type": "application/json",',
      "            # One key per business event: retries with the same key are safe.",
      '            "idempotency-key": f"order-{order_id}",',
      "        },",
      "    )",
      "    with urllib.request.urlopen(req, timeout=10) as res:",
      "        return json.load(res)",
    );
  }

  return lines(
    "// Send an event from your backend (Node 18+ or any runtime with fetch).",
    `const PROJECT_ID = "${projectId}";`,
    "const API_KEY = process.env.WEBHOOK_API_KEY; // whk_live_...",
    "",
    "export async function sendOrderCreated(orderId: string, total: number) {",
    `  const res = await fetch("${API_ORIGIN}/v1/projects/" + PROJECT_ID + "/events", {`,
    '    method: "POST",',
    "    headers: {",
    '      authorization: "Bearer " + API_KEY,',
    '      "content-type": "application/json",',
    "      // One key per business event: retries with the same key are safe.",
    '      "idempotency-key": "order-" + orderId,',
    "    },",
    '    body: JSON.stringify({ type: "order.created", payload: { orderId, total } }),',
    "  });",
    '  if (!res.ok) throw new Error("Event rejected: " + res.status);',
    "  return res.json();",
    "}",
  );
}

export function verifySnippet(lang: "typescript" | "python"): string {
  if (lang === "python") {
    return lines(
      "import base64",
      "import hashlib",
      "import hmac",
      "import os",
      "import time",
      "",
      "# Keep the signing secret (whsec_...) in the environment, never in source.",
      'SECRET = os.environ["WEBHOOK_SECRET"]',
      "",
      "def verify_webhook(raw_body: bytes, headers) -> bool:",
      "    # raw_body must be the exact bytes received, before any JSON parsing.",
      '    msg_id = headers.get("webhook-id")',
      '    ts = headers.get("webhook-timestamp")',
      '    sig = headers.get("webhook-signature")',
      "    if not msg_id or not ts or not sig:",
      "        return False",
      "    try:",
      "        ts_int = int(ts)",
      "    except ValueError:",
      "        return False",
      "    # Reject anything older than 5 minutes (replay protection).",
      "    if abs(time.time() - ts_int) > 300:",
      "        return False",
      '    key = base64.b64decode(SECRET.removeprefix("whsec_"))',
      '    signed = msg_id.encode() + b"." + ts.encode() + b"." + raw_body',
      "    expected = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest()).decode()",
      "    return any(",
      '        part.startswith("v1,") and hmac.compare_digest(part[3:], expected)',
      '        for part in sig.split(" ")',
      "    )",
    );
  }

  return lines(
    'import { createHmac, timingSafeEqual } from "node:crypto";',
    "",
    "// Keep the signing secret (whsec_...) in the environment, never in source.",
    "const SECRET = process.env.WEBHOOK_SECRET!;",
    "",
    "export function verifyWebhook(rawBody: string, headers: Record<string, string | undefined>): boolean {",
    '  const id = headers["webhook-id"];',
    '  const ts = headers["webhook-timestamp"];',
    '  const sig = headers["webhook-signature"];',
    "  if (!id || !ts || !sig) return false;",
    "",
    "  // Reject anything older than 5 minutes (replay protection).",
    "  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;",
    "",
    '  const key = Buffer.from(SECRET.replace(/^whsec_/, ""), "base64");',
    '  const expected = createHmac("sha256", key).update(id + "." + ts + "." + rawBody, "utf8").digest();',
    "",
    '  return sig.split(" ").some((part) => {',
    '    if (!part.startsWith("v1,")) return false;',
    '    const got = Buffer.from(part.slice(3), "base64");',
    "    return got.length === expected.length && timingSafeEqual(got, expected);",
    "  });",
    "}",
  );
}
