/* global __ENV, __ITER */
import http from "k6/http";
import { sleep } from "k6";
import { Trend } from "k6/metrics";

const API = __ENV.API || "http://localhost:3000";
const KEY = __ENV.API_KEY;
const PROJECT = __ENV.PROJECT;
const ACCESS = __ENV.ACCESS_TOKEN; // user JWT for reading deliveries
const e2e = new Trend("e2e_delivery_seconds", true);

export const options = { vus: 1, iterations: 100 };

export default function () {
  const idem = `e2e-${__ITER}-${Date.now()}`;
  const t0 = Date.now();
  const ingest = http.post(
    `${API}/v1/projects/${PROJECT}/events`,
    JSON.stringify({ type: "order.created", payload: { id: idem } }),
    {
      headers: {
        authorization: `Bearer ${KEY}`,
        "content-type": "application/json",
        "idempotency-key": idem,
      },
    },
  );
  const eventId = ingest.json("id");

  for (let i = 0; i < 300; i++) {
    const r = http.get(`${API}/v1/projects/${PROJECT}/deliveries?eventId=${eventId}`, {
      headers: { authorization: `Bearer ${ACCESS}` },
    });
    const rows = r.json("data") || [];
    if (rows.length > 0 && rows.every((d) => d.status === "succeeded")) {
      e2e.add((Date.now() - t0) / 1000);
      return;
    }
    sleep(0.2);
  }
}
