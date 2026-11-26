/* global __ENV, __VU, __ITER */
import http from "k6/http";
import { check } from "k6";

const API = __ENV.API || "http://localhost:3000";
const KEY = __ENV.API_KEY; // whk_live_... with events:write
const PROJECT = __ENV.PROJECT;

export const options = {
  scenarios: {
    ingest: {
      executor: "constant-arrival-rate",
      rate: Number(__ENV.RATE || 200),
      timeUnit: "1s",
      duration: __ENV.DURATION || "60s",
      preAllocatedVUs: 100,
      maxVUs: 400,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<250"],
  },
};

export default function () {
  const idem = `k6-${__VU}-${__ITER}-${Date.now()}`;
  const res = http.post(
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
  check(res, { accepted: (r) => r.status === 202 });
}
