import type { Delivery, DeliveryAttempt } from "../api/types";
import { ApiError } from "../api/client";
import ErrorBox from "../components/ErrorBox";
import StatusBadge from "../components/StatusBadge";

export default function DeliveryAttemptsView({
  delivery,
  attempts,
  loading,
  error,
}: {
  delivery: Delivery;
  attempts: DeliveryAttempt[] | undefined;
  loading: boolean;
  error: unknown;
}) {
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted">Status</dt>
        <dd>
          <StatusBadge status={delivery.status} />
        </dd>
        <dt className="text-muted">Endpoint</dt>
        <dd className="ui-mono text-xs text-fg-secondary">{delivery.endpointId}</dd>
        <dt className="text-muted">Event</dt>
        <dd className="ui-mono text-xs text-fg-secondary">{delivery.eventId}</dd>
        <dt className="text-muted">Attempts</dt>
        <dd className="tabular-nums">{delivery.attemptCount}</dd>
        <dt className="text-muted">Next attempt</dt>
        <dd className="text-fg-secondary">{new Date(delivery.nextAttemptAt).toLocaleString()}</dd>
        {delivery.deadReason ? (
          <>
            <dt className="text-muted">Dead reason</dt>
            <dd className="text-danger">{delivery.deadReason}</dd>
          </>
        ) : null}
        {delivery.replayOfId ? (
          <>
            <dt className="text-muted">Replay of</dt>
            <dd className="ui-mono text-xs text-fg-secondary">{delivery.replayOfId}</dd>
          </>
        ) : null}
      </dl>

      <div>
        <h3 className="ui-section-label mb-3">Attempt history</h3>
        <ErrorBox
          message={
            error instanceof ApiError
              ? error.message
              : error
                ? "Failed to load attempts"
                : null
          }
        />
        {loading && (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="ui-skeleton h-20" />
            ))}
          </div>
        )}
        {attempts?.length === 0 && (
          <p className="text-sm text-muted">No attempts recorded yet.</p>
        )}
        {attempts && attempts.length > 0 && (
          <ol className="space-y-2">
            {attempts.map((a) => (
              <li key={a.id} className="rounded-md border border-border bg-bg p-3.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-fg">Attempt {a.attemptNo}</span>
                  <span className="text-xs text-muted">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted">
                  <div>
                    HTTP{" "}
                    <span className="ui-mono text-fg">{a.statusCode ?? "—"}</span>
                  </div>
                  <div>
                    Latency{" "}
                    <span className="tabular-nums text-fg">
                      {a.latencyMs !== null ? `${String(a.latencyMs)} ms` : "—"}
                    </span>
                  </div>
                  <div>
                    Error <span className="text-fg">{a.errorType ?? "none"}</span>
                  </div>
                </div>
                {a.responseBody ? (
                  <pre className="ui-mono mt-3 max-h-40 overflow-auto rounded-md border border-border bg-panel p-2.5 text-[11px] text-fg-secondary">
                    {a.responseBody}
                  </pre>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}