import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Delivery, DeliveryStatus } from "../api/types";
import { Badge, type BadgeProps } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Drawer } from "../components/ui/Drawer";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton, SkeletonTable } from "../components/ui/Skeleton";
import { useAttempts, useDeliveries, useReplay } from "../hooks/useDeliveries";
import { useEndpoints } from "../hooks/useEndpoints";
import { fmtMs, localToIso } from "../lib/format";

type Filter = "all" | DeliveryStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "in_flight", label: "In flight" },
  { value: "succeeded", label: "Succeeded" },
  { value: "dead", label: "Failed" },
];

const STATUS_TONE: Record<DeliveryStatus, NonNullable<BadgeProps["tone"]>> = {
  pending: "accent",
  in_flight: "accent",
  succeeded: "ok",
  dead: "danger",
};

function messageOf(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Something went wrong. Try again.";
}

function AttemptsDrawer({ projectId, delivery }: { projectId: string; delivery: Delivery }) {
  const attempts = useAttempts(projectId, delivery.id);
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted">Status</dt>
        <dd>
          <Badge tone={STATUS_TONE[delivery.status]}>{delivery.status.replace("_", " ")}</Badge>
        </dd>
        <dt className="text-muted">Attempts</dt>
        <dd className="tabular-nums">{delivery.attemptCount}</dd>
        {delivery.deadReason ? (
          <>
            <dt className="text-muted">Reason</dt>
            <dd className="text-danger">{delivery.deadReason}</dd>
          </>
        ) : null}
      </dl>

      <div>
        <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Attempt history
        </h3>
        {attempts.isLoading ? (
          <Skeleton className="h-24" />
        ) : (attempts.data?.data.length ?? 0) === 0 ? (
          <p className="text-sm text-muted">No attempts recorded yet.</p>
        ) : (
          <ol className="space-y-3">
            {(attempts.data?.data ?? []).map((a) => (
              <li key={a.id} className="rounded-xl border border-border bg-black/30 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Attempt {a.attemptNo}</span>
                  <span className="text-xs text-muted">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 flex gap-5 text-xs text-muted">
                  <span>
                    HTTP <span className="text-fg">{a.statusCode ?? "—"}</span>
                  </span>
                  <span>
                    Latency <span className="text-fg">{fmtMs(a.latencyMs)}</span>
                  </span>
                  <span>
                    Error <span className="text-fg">{a.errorType ?? "none"}</span>
                  </span>
                </div>
                {a.responseBody ? (
                  <pre className="mono mt-3 max-h-36 overflow-auto rounded-lg bg-black/40 p-3 text-[11px] text-fg-secondary">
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

export default function DeliveriesPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const [filter, setFilter] = useState<Filter>("all");
  const [endpointId, setEndpointId] = useState<string>("");
  const [from, setFrom] = useState<string>("");
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [confirmReplay, setConfirmReplay] = useState<Delivery | null>(null);

  const fromIso = localToIso(from);

  const filters = {
    ...(filter !== "all" ? { status: filter } : {}),
    ...(endpointId ? { endpointId } : {}),
    ...(fromIso ? { from: fromIso } : {}),
  };

  const endpoints = useEndpoints(projectId);
  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useDeliveries(
    projectId,
    filters,
  );
  const { replayOne } = useReplay(projectId);

  const rows: Delivery[] = data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <PageHeader
        title="Deliveries"
        description="Every attempt to send an event to an endpoint. Refreshes every 10 seconds."
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="glass flex gap-1 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => {
                setFilter(f.value);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${filter === f.value ? "bg-white/10 text-fg" : "text-muted hover:text-fg"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          value={endpointId}
          onChange={(e) => {
            setEndpointId(e.target.value);
          }}
          className="h-9 rounded-xl border border-border bg-black/30 px-3 text-xs text-fg outline-none focus:border-accent"
        >
          <option value="">All endpoints</option>
          {(endpoints.data?.data ?? []).map((ep) => (
            <option key={ep.id} value={ep.id}>
              {ep.url.length > 40 ? `${ep.url.slice(0, 40)}…` : ep.url}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
          }}
          className="h-9 rounded-xl border border-border bg-black/30 px-3 text-xs text-fg outline-none focus:border-accent"
        />
      </div>

      <ErrorBanner message={messageOf(error)} />

      {isLoading ? (
        <SkeletonTable rows={6} cols={5} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="📭"
          title="No deliveries match"
          body="Try a different status or clear the filters. Deliveries appear once an event matches an endpoint."
        />
      ) : (
        <div className="glass overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Attempts</th>
                  <th className="px-5 py-3 font-medium">Detail</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((d) => (
                  <tr key={d.id} className="transition hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(d);
                        }}
                        className="focus:outline-none"
                      >
                        <Badge tone={STATUS_TONE[d.status]}>{d.status.replace("_", " ")}</Badge>
                      </button>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-fg-secondary">{d.attemptCount}</td>
                    <td className="px-5 py-3.5 text-muted">
                      {d.deadReason ?? (d.replayOfId ? "Replay" : "—")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-muted">
                      {new Date(d.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelected(d);
                          }}
                        >
                          Inspect
                        </Button>
                        {d.status === "dead" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setConfirmReplay(d);
                            }}
                          >
                            Replay
                          </Button>
                        ) : null}
                        <Link
                          to={`/projects/${projectId}/events/${d.eventId}`}
                          className="inline-flex h-8 items-center rounded-lg px-3 text-xs text-muted hover:text-fg"
                        >
                          Event
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hasNextPage ? (
        <div className="mt-5 flex justify-center">
          <Button
            variant="secondary"
            loading={isFetchingNextPage}
            onClick={() => {
              void fetchNextPage();
            }}
          >
            Load more
          </Button>
        </div>
      ) : null}

      <Drawer
        open={selected !== null}
        title={selected ? `Delivery ${selected.id.slice(0, 10)}…` : ""}
        onClose={() => {
          setSelected(null);
        }}
      >
        {selected ? <AttemptsDrawer projectId={projectId} delivery={selected} /> : null}
      </Drawer>

      <Modal
        open={confirmReplay !== null}
        title="Replay this delivery?"
        onClose={() => {
          setConfirmReplay(null);
        }}
      >
        <div className="space-y-5">
          <p className="text-sm text-fg-secondary">
            This creates a new delivery to the same endpoint. The original stays in your history.
            Your receiver may get the event again, so make sure it handles duplicates.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmReplay(null);
              }}
            >
              Cancel
            </Button>
            <Button
              loading={replayOne.isPending}
              onClick={() => {
                if (!confirmReplay) return;
                replayOne.mutate(confirmReplay.id, {
                  onSettled: () => {
                    setConfirmReplay(null);
                  },
                });
              }}
            >
              Replay delivery
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
