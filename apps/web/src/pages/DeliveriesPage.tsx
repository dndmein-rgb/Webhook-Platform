
import { useState } from "react";
import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { DeliveryFilters } from "../api/deliveries";
import type { Delivery, DeliveryStatus } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import Drawer from "../components/Drawer";
import ErrorBox from "../components/ErrorBox";
import { inputClass } from "../components/FormField";
import StatusBadge from "../components/StatusBadge";
import { useAttempts, useDeliveries, useReplay } from "../hooks/useDeliveries";
import DeliveryAttemptsView from "./DeliveryAttemptsView";

const STATUSES: ("" | DeliveryStatus)[] = [
  "",
  "pending",
  "in_flight",
  "succeeded",
  "dead",
];

function errorText(err: unknown): string | null {
  if (!err) return null;

  return err instanceof ApiError || err instanceof Error
    ? err.message
    : "Something went wrong";
}

export default function DeliveriesPage() {
  const { projectId = "" } = useParams();

  const [status, setStatus] = useState<"" | DeliveryStatus>("");
  const [eventId, setEventId] = useState("");
  const [endpointId, setEndpointId] = useState("");
  const [selected, setSelected] = useState<Delivery | null>(null);

  const trimmedEventId = eventId.trim();
  const trimmedEndpointId = endpointId.trim();

  const filters: Omit<DeliveryFilters, "cursor"> = {
    ...(status !== "" ? { status } : {}),
    ...(trimmedEventId !== "" ? { eventId: trimmedEventId } : {}),
    ...(trimmedEndpointId !== "" ? { endpointId: trimmedEndpointId } : {}),
  };

  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useDeliveries(projectId, filters);

  const { replayOne, replayEvent } = useReplay(projectId);
  const attempts = useAttempts(projectId, selected?.id ?? null);

  const rows = data?.pages.flatMap((page) => page.data) ?? [];
  const actionError = errorText(replayOne.error ?? replayEvent.error);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Deliveries</h1>
        <p className="text-sm text-muted">
          Every attempt to send an event to an endpoint.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as "" | DeliveryStatus);
          }}
          className={inputClass}
          aria-label="Status"
        >
          {STATUSES.map((s) => (
            <option key={s || "all"} value={s}>
              {s === "" ? "All statuses" : s.replace("_", " ")}
            </option>
          ))}
        </select>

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

        {trimmedEventId !== "" && (
          <button
            onClick={() => {
              replayEvent.mutate(trimmedEventId);
            }}
            disabled={replayEvent.isPending}
            className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/50 disabled:opacity-50"
          >
            {replayEvent.isPending ? "Replaying…" : "Replay this event"}
          </button>
        )}
      </div>

      <ErrorBox message={errorText(error) ?? actionError} />

      {isLoading ? (
        <p className="text-muted">Loading deliveries…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted">
          No deliveries match these filters.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-panel">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Attempts</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {rows.map((d) => (
                  <tr key={d.id} className="hover:bg-border/30">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => {
                          setSelected(d);
                        }}
                        className="text-left"
                      >
                        <StatusBadge status={d.status} />
                      </button>
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {d.attemptCount}
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {d.deadReason ?? (d.replayOfId ? "replay" : "—")}
                    </td>

                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {d.eventId.slice(0, 12)}…
                    </td>

                    <td className="px-4 py-3 text-muted">
                      {new Date(d.createdAt).toLocaleString()}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => {
                            setSelected(d);
                          }}
                          className="rounded-md px-3 py-1.5 text-sm hover:bg-border/50"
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
                onClick={() => {
                  void fetchNextPage();
                }}
                disabled={isFetchingNextPage}
                className="rounded-md border border-border px-4 py-2 text-sm hover:bg-border/50 disabled:opacity-50"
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
