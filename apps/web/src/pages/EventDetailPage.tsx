import { Link, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { replayEvent } from "../api/deliveries";
import ConfirmButton from "../components/ConfirmButton";
import { DeliveryRow } from "../components/DeliveryPanel";
import ErrorBox from "../components/ErrorBox";
import JsonView from "../components/JsonView";
import { useEvent } from "../hooks/useEvents";
import { useEventDeliveries } from "../hooks/useEventDeliveries";

export default function EventDetailPage() {
  const { projectId = "", eventId = "" } = useParams();
  const qc = useQueryClient();
  const event = useEvent(projectId, eventId);
  const deliveries = useEventDeliveries(projectId, eventId);

  const replay = useMutation({
    mutationFn: () => replayEvent(projectId, eventId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["projects", projectId, "event-deliveries", eventId] });
    },
  });

  const rows = deliveries.data?.data ?? [];
  const failed = rows.filter((d) => d.status === "dead").length;
  const succeeded = rows.filter((d) => d.status === "succeeded").length;

  const errorMsg =
    event.error instanceof ApiError
      ? event.error.message
      : event.error
        ? "Failed to load event"
        : replay.error instanceof ApiError
          ? replay.error.message
          : null;

  return (
    <div className="space-y-6">
      <Link to={`/projects/${projectId}/events`} className="text-sm text-muted hover:text-white">
        ← Back to events
      </Link>

      {event.isLoading && <p className="text-muted">Loading event…</p>}
      <ErrorBox message={errorMsg} />

      {event.data && (
        <>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Event</p>
              <h1 className="font-mono text-xl font-semibold">{event.data.type}</h1>
              <p className="mt-1 font-mono text-xs text-muted">{event.data.id}</p>
              <p className="mt-1 text-xs text-muted">
                Received {new Date(event.data.createdAt).toLocaleString()}
              </p>
            </div>
            <ConfirmButton
              label="Replay all"
              confirmLabel="Replay to every endpoint"
              disabled={replay.isPending || rows.length === 0}
              onConfirm={() => { replay.mutate(); }}
            />
          </header>

          <section className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-panel p-4">
              <div className="text-xs uppercase tracking-wide text-muted">Deliveries</div>
              <div className="mt-1 text-2xl font-semibold">{rows.length}</div>
            </div>
            <div className="rounded-xl border border-border bg-panel p-4">
              <div className="text-xs uppercase tracking-wide text-muted">Succeeded</div>
              <div className="mt-1 text-2xl font-semibold text-ok">{succeeded}</div>
            </div>
            <div className="rounded-xl border border-border bg-panel p-4">
              <div className="text-xs uppercase tracking-wide text-muted">Dead</div>
              <div className={`mt-1 text-2xl font-semibold ${failed ? "text-danger" : ""}`}>
                {failed}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Where it was sent</h2>
            {deliveries.isLoading ? (
              <p className="text-muted">Loading deliveries…</p>
            ) : rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted">
                No endpoint subscribed to this event type when it was received, so nothing was
                sent. Check the endpoint's event types.
              </p>
            ) : (
              <ul className="space-y-2">
                {rows.map((d) => (
                  <DeliveryRow key={d.id} projectId={projectId} delivery={d} />
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Payload</h2>
            <JsonView value={event.data.payload} />
          </section>
        </>
      )}
    </div>
  );
}