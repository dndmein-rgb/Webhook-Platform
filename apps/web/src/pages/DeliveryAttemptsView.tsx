import ErrorBox from "../components/ErrorBox";
import StatusBadge from "../components/StatusBadge";
import { ApiError } from "../api/client";
import type { Delivery, DeliveryAttempt } from "../api/types";

interface Props {
  delivery: Delivery;
  attempts: DeliveryAttempt[] | undefined;
  loading: boolean;
  error: unknown;
}

export default function DeliveryAttemptsView({ delivery, attempts, loading, error }: Props) {
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted">Status</dt>
        <dd>
          <StatusBadge status={delivery.status} />
        </dd>
        <dt className="text-muted">Endpoint</dt>
        <dd className="font-mono text-xs">{delivery.endpointId}</dd>
        <dt className="text-muted">Event</dt>
        <dd className="font-mono text-xs">{delivery.eventId}</dd>
        <dt className="text-muted">Next attempt</dt>
        <dd>{new Date(delivery.nextAttemptAt).toLocaleString()}</dd>
        {delivery.deadReason && (
          <>
            <dt className="text-muted">Dead reason</dt>
            <dd>{delivery.deadReason}</dd>
          </>
        )}
      </dl>

      <div>
        <h3 className="mb-3 text-sm font-medium text-muted">Attempts</h3>
        <ErrorBox
          message={
            error instanceof ApiError ? error.message : error ? "Failed to load attempts" : null
          }
        />
        {loading && <p className="text-sm text-muted">Loading attempts…</p>}
        {attempts?.length === 0 && (
          <p className="text-sm text-muted">No attempts recorded yet.</p>
        )}
        {attempts && attempts.length > 0 && (
          <ol className="space-y-3">
            {attempts.map((a) => (
              <li key={a.id} className="rounded-md border border-border bg-bg p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Attempt {a.attemptNo}</span>
                  <span className="text-muted">{new Date(a.createdAt).toLocaleString()}</span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted">
                  <div>
                    HTTP{" "}
                    <span className="text-white">{a.statusCode ?? "—"}</span>
                  </div>
                  <div>
                    Latency{" "}
                    <span className="text-white">
                      {a.latencyMs !== null ? `${String(a.latencyMs)} ms` : "—"}
                    </span>
                  </div>
                  <div>
                    Error <span className="text-white">{a.errorType ?? "none"}</span>
                  </div>
                </div>
                {a.responseBody && (
                  <pre className="mt-3 max-h-40 overflow-auto rounded-md bg-panel p-3 font-mono text-xs">
                    {a.responseBody}
                  </pre>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}