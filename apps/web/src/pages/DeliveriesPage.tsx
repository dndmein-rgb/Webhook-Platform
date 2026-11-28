import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { DeliveryFilters } from "../api/deliveries";
import type { Delivery, DeliveryStatus } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import Drawer from "../components/Drawer";
import ErrorBox from "../components/ErrorBox";
import { inputClass } from "../components/FormField";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import { useAttempts, useDeliveries, useReplay } from "../hooks/useDeliveries";
import DeliveryAttemptsView from "./DeliveryAttemptsView";

const STATUSES: ("" | DeliveryStatus)[] = ["", "pending", "in_flight", "succeeded", "dead"];

function errorText(err: unknown): string | null {
  if (!err) return null;
  if (err instanceof ApiError) {
    return err.isNetwork ? err.message : `${err.message} (${String(err.status)})`;
  }
  return err instanceof Error ? err.message : "Something went wrong";
}

export default function DeliveriesPage() {
  const { projectId = "" } = useParams();

  const [status, setStatus] = useState<"" | DeliveryStatus>("");
  const [eventId, setEventId] = useState("");
  const [endpointId, setEndpointId] = useState("");
  const [selected, setSelected] = useState<Delivery | null>(null);

  const filters = useMemo<Omit<DeliveryFilters, "cursor">>(
    () => ({
      ...(status !== "" ? { status } : {}),
      ...(eventId.trim() !== "" ? { eventId: eventId.trim() } : {}),
      ...(endpointId.trim() !== "" ? { endpointId: endpointId.trim() } : {}),
    }),
    [status, eventId, endpointId],
  );
    const filtersActive = status !== "" || eventId.trim() !== "" || endpointId.trim() !== "";

  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } =
    useDeliveries(projectId, filters);
  const { replayOne, replayEvent } = useReplay(projectId);
  const attempts = useAttempts(projectId, selected?.id ?? null);

  const rows = data?.pages.flatMap((p) => p.data) ?? [];
  const actionError = errorText(replayOne.error ?? replayEvent.error);
  const listError = errorText(error);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deliveries</h1>
          <p className="mt-1 text-sm text-muted">Every attempt to send an event to an endpoint.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void refetch();
          }}
          className="rounded-md border border-border px-3 py-2 text-sm text-muted hover:bg-border/40 hover:text-white"
        >
          Refresh
        </button>
      </header>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-panel p-4 md:grid-cols-[180px_1fr_1fr_auto]">
        <label className="block">
          <span className="sr-only">Status</span>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | DeliveryStatus);
            }}
            className={inputClass}
          >
            {STATUSES.map((s) => (
              <option key={s || "all"} value={s}>
                {s === "" ? "All statuses" : s.replace("_", " ")}
              </option>
            ))}
          </select>
        </label>

        <input
          value={eventId}
          onChange={(e) => {
            setEventId(e.target.value);
          }}
          placeholder="Filter by event ID"
          className={`${inputClass} font-mono text-xs`}
        />

        <input
          value={endpointId}
          onChange={(e) => {
            setEndpointId(e.target.value);
          }}
          placeholder="Filter by endpoint ID"
          className={`${inputClass} font-mono text-xs`}
        />

        {eventId.trim() !== "" && (
          <button
            type="button"
            onClick={() => {
              replayEvent.mutate(eventId.trim());
            }}
            disabled={replayEvent.isPending}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {replayEvent.isPending ? "Replaying…" : "Replay event"}
          </button>
        )}
      </div>

      <ErrorBox message={listError ?? actionError} />

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-panel" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No deliveries match"
          body={
            filtersActive
              ? "Clear the filters to see every delivery."
              : "A delivery is created each time an event matches an endpoint. Send a test event to see one."
          }
          action={
            filtersActive ? (
              <button
                type="button"
                onClick={() => {
                  setStatus("");
                  setEventId("");
                  setEndpointId("");
                }}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
              >
                Clear filters
              </button>
            ) : (
              <Link
                to={`/projects/${projectId}/connect`}
                className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
              >
                Send a test event
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-panel">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Attempts</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((d) => (
                  <tr key={d.id} className="transition hover:bg-border/30">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(d);
                        }}
                        className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <StatusBadge status={d.status} />
                      </button>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted">{d.attemptCount}</td>
                    <td className="px-4 py-3 text-muted">
                      {d.deadReason ?? (d.replayOfId ? "replay" : "—")}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {d.eventId.slice(0, 12)}…
                    </td>
                    <td className="px-4 py-3 text-muted">{new Date(d.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(d);
                          }}
                          className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-border/50 hover:text-white"
                        >
                          Inspect
                        </button>
                        {d.status === "dead" && (
                          <ConfirmButton
                            label="Replay"
                            confirmLabel="Replay now"
                            disabled={replayOne.isPending}
                            onConfirm={() => {
                              replayOne.mutate(d.id);
                            }}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hasNextPage && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  void fetchNextPage();
                }}
                disabled={isFetchingNextPage}
                className="rounded-md border border-border px-4 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
              >
                {isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}

      <Drawer
        open={selected !== null}
        title={selected ? `Delivery ${selected.id.slice(0, 12)}…` : ""}
        onClose={() => {
          setSelected(null);
        }}
      >
        {selected && (
          <DeliveryAttemptsView
            delivery={selected}
            attempts={attempts.data?.data}
            loading={attempts.isLoading}
            error={attempts.error}
          />
        )}
      </Drawer>
    </div>
  );
}