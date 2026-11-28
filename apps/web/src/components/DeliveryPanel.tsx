import { useAttempts } from "../hooks/useDeliveries";
import { useEventDeliveries } from "../hooks/useEventDeliveries";
import type { Delivery } from "../api/types";
import { fmtMs, isTerminal } from "../lib/format";
import StatusBadge from "./StatusBadge";

function ResponseSummary({ projectId, deliveryId }: { projectId: string; deliveryId: string }) {
  const attempts = useAttempts(projectId, deliveryId);
  const last = attempts.data?.data.at(-1);

  if (attempts.isLoading) return <p className="text-xs text-muted">Loading response…</p>;
  if (!last) return <p className="text-xs text-muted">Waiting for the first attempt…</p>;

  const ok = last.statusCode !== null && last.statusCode >= 200 && last.statusCode <= 299;

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-border bg-bg p-3 text-xs">
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <span>
          HTTP{" "}
          <b className={ok ? "text-ok" : "text-danger"}>{last.statusCode ?? "no response"}</b>
        </span>
        <span>
          Latency <b>{fmtMs(last.latencyMs)}</b>
        </span>
        <span>
          Attempt <b>{last.attemptNo}</b>
        </span>
        {last.errorType && (
          <span>
            Error <b className="text-danger">{last.errorType}</b>
          </span>
        )}
      </div>
      {last.responseBody ? (
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded bg-panel p-2 font-mono text-[11px] text-slate-300">
          {last.responseBody}
        </pre>
      ) : (
        <p className="text-muted">Receiver returned no body.</p>
      )}
    </div>
  );
}

export function DeliveryRow({ projectId, delivery }: { projectId: string; delivery: Delivery }) {
  return (
    <li className="rounded-lg border border-border bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <StatusBadge status={delivery.status} />
          <span className="font-mono text-xs text-muted">
            endpoint {delivery.endpointId.slice(0, 8)}…
          </span>
        </div>
        <span className="text-xs text-muted">
          {delivery.attemptCount} attempt{delivery.attemptCount === 1 ? "" : "s"}
          {delivery.deadReason ? ` · ${delivery.deadReason}` : ""}
        </span>
      </div>
      <ResponseSummary projectId={projectId} deliveryId={delivery.id} />
    </li>
  );
}

/**
 * Shows whether a test event was actually delivered. Polls until every delivery is terminal.
 * The headline is derived from real delivery state, not from the "accepted" response.
 */
export function TestDeliveryPanel({ projectId, eventId }: { projectId: string; eventId: string }) {
  const q = useEventDeliveries(projectId, eventId);
  const rows = q.data?.data ?? [];
  const allTerminal = rows.length > 0 && rows.every((d) => isTerminal(d.status));
  const allSucceeded = allTerminal && rows.every((d) => d.status === "succeeded");

  let headline = "Event accepted. Matching endpoints are being resolved…";
  let tone = "border-border bg-bg text-muted";
  if (rows.length > 0 && !allTerminal) {
    headline = "Delivering to your endpoint…";
    tone = "border-accent/30 bg-accent/10 text-accent";
  }
  if (allSucceeded) {
    headline = "Delivered. Your endpoint returned a 2xx response.";
    tone = "border-ok/30 bg-ok/10 text-ok";
  }
  if (allTerminal && !allSucceeded) {
    headline = "Not delivered. Check the response below and fix your receiver, then replay.";
    tone = "border-danger/30 bg-danger/10 text-danger";
  }

  return (
    <div className="space-y-3">
      <div className={`rounded-lg border px-4 py-3 text-sm font-medium ${tone}`}>{headline}</div>
      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((d) => (
            <DeliveryRow key={d.id} projectId={projectId} delivery={d} />
          ))}
        </ul>
      )}
    </div>
  );
}