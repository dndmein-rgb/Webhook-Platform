import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { Badge, type BadgeProps } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useEvent } from "../hooks/useEvents";
import { useEventDeliveries } from "../hooks/useEventDeliveries";
import type { DeliveryStatus } from "../api/types";

const STATUS_TONE: Record<DeliveryStatus, NonNullable<BadgeProps["tone"]>> = {
  pending: "accent",
  in_flight: "accent",
  succeeded: "ok",
  dead: "danger",
};

export default function EventDetailPage() {
  const { projectId = "", eventId = "" } = useParams<{ projectId: string; eventId: string }>();
  const event = useEvent(projectId, eventId);
  const deliveries = useEventDeliveries(projectId, eventId);

  const errorText =
    event.error instanceof ApiError
      ? event.error.message
      : event.error
        ? "Failed to load this event."
        : null;

  return (
    <>
      <PageHeader
        title={event.data?.type ?? "Event"}
        {...(event.data
          ? { description: `Received ${new Date(event.data.createdAt).toLocaleString()}` }
          : {})}
        actions={
          <Link
            to={`/projects/${projectId}/events`}
            className="inline-flex h-9 items-center rounded-xl border border-border bg-surface-strong px-4 text-sm font-medium hover:border-border-strong"
          >
            ← All events
          </Link>
        }
      />

      <ErrorBanner message={errorText} />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card header={<h2 className="text-sm font-semibold">Payload</h2>}>
            {event.isLoading ? (
              <Skeleton className="h-48" />
            ) : (
              <pre className="mono max-h-[28rem] overflow-auto rounded-xl bg-black/40 p-4 text-[12px] leading-relaxed text-fg-secondary">
                {JSON.stringify(event.data?.payload ?? null, null, 2)}
              </pre>
            )}
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card
            header={<h2 className="text-sm font-semibold">Delivery timeline</h2>}
            padded={false}
          >
            {deliveries.isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </div>
            ) : (deliveries.data?.data.length ?? 0) === 0 ? (
              <p className="p-5 text-sm text-muted">
                No deliveries yet. Fan-out is resolving matching endpoints.
              </p>
            ) : (
              <ol className="relative space-y-0 p-5">
                {(deliveries.data?.data ?? []).map((d, i, arr) => (
                  <li key={d.id} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < arr.length - 1 ? (
                      <span
                        aria-hidden
                        className="absolute left-[11px] top-6 h-full w-px bg-border"
                      />
                    ) : null}
                    <span
                      aria-hidden
                      className={`relative z-10 mt-1 h-[22px] w-[22px] shrink-0 rounded-full ring-4 ring-bg ${
                        d.status === "succeeded"
                          ? "bg-ok"
                          : d.status === "dead"
                            ? "bg-danger"
                            : "bg-accent"
                      }`}
                    />
                    <div className="min-w-0 flex-1 rounded-xl border border-border bg-black/20 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge tone={STATUS_TONE[d.status]}>{d.status.replace("_", " ")}</Badge>
                        <span className="text-xs text-muted">{d.attemptCount} attempts</span>
                      </div>
                      <p className="mono mt-2 truncate text-[11px] text-muted">
                        endpoint {d.endpointId}
                      </p>
                      {d.deadReason ? (
                        <p className="mt-2 text-xs text-danger">{d.deadReason}</p>
                      ) : null}
                      <Link
                        to={`/projects/${projectId}/deliveries`}
                        className="mt-3 inline-block text-xs font-medium text-accent hover:underline"
                      >
                        Inspect attempts →
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
