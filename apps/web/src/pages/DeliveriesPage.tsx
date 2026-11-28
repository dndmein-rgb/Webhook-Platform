import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { DeliveryFilters } from "../api/deliveries";
import type { Delivery, DeliveryStatus } from "../api/types";
import ConfirmButton from "../components/ConfirmButton";
import ConfirmDialog from "../components/ConfirmDialog";
import Drawer from "../components/Drawer";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import { inputClass } from "../components/FormField";
import StatusBadge from "../components/StatusBadge";
import { useAttempts, useDeliveries, useReplay } from "../hooks/useDeliveries";
import { useEndpoints } from "../hooks/useEndpoints";
import { localToIso } from "../lib/format";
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
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [bulkPreview, setBulkPreview] = useState<{ endpointId: string; matched: number; willReplay: number; limit: number } | null>(null);

  const filters = useMemo<Omit<DeliveryFilters, "cursor">>(() => {
    const fromIso = localToIso(from);
    const toIso = localToIso(to);
    const trimmedEventId = eventId.trim();
  
    return {
      ...(status !== "" ? { status } : {}),
      ...(trimmedEventId ? { eventId: trimmedEventId } : {}),
      ...(endpointId ? { endpointId } : {}),
      ...(fromIso ? { from: fromIso } : {}),
      ...(toIso ? { to: toIso } : {}),
    };
  }, [status, eventId, endpointId, from, to]);
  const filtersActive = Object.keys(filters).length > 0;

  const endpoints = useEndpoints(projectId);
  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } =
    useDeliveries(projectId, filters);
  const { replayOne, replayEvent, replayDeadPreview, replayDeadRun } = useReplay(projectId);
  const attempts = useAttempts(projectId, selected?.id ?? null);

  const rows = data?.pages.flatMap((p) => p.data) ?? [];
  const actionError = errorText(replayOne.error ?? replayEvent.error ?? replayDeadRun.error ?? replayDeadPreview.error);

  async function openBulkPreview(): Promise<void> {
    if (!endpointId) return;
    const p = await replayDeadPreview.mutateAsync(endpointId);
    setBulkPreview({ endpointId, matched: p.matched, willReplay: p.willReplay, limit: p.limit });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deliveries</h1>
          <p className="mt-1 text-sm text-muted">Every attempt to send an event to an endpoint.</p>
        </div>
        <div className="flex gap-2">
          {endpointId && (
            <button
              type="button"
              onClick={() => { void openBulkPreview().catch(() => undefined); }}
              disabled={replayDeadPreview.isPending}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
            >
              {replayDeadPreview.isPending ? "Checking…" : "Replay dead for endpoint"}
            </button>
          )}
          <button
            type="button"
            onClick={() => { void refetch(); }}
            className="rounded-md border border-border px-3 py-2 text-sm text-muted hover:bg-border/40 hover:text-white"
          >
            Refresh
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-panel p-4 md:grid-cols-6">
        <label className="block">
          <span className="text-xs text-muted">Status</span>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value as "" | DeliveryStatus); }}
            className={inputClass}
          >
            {STATUSES.map((s) => (
              <option key={s || "all"} value={s}>
                {s === "" ? "All statuses" : s.replace("_", " ")}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-muted">Endpoint</span>
          <select
            value={endpointId}
            onChange={(e) => { setEndpointId(e.target.value); }}
            className={inputClass}
          >
            <option value="">All endpoints</option>
            {(endpoints.data?.data ?? []).map((ep) => (
              <option key={ep.id} value={ep.id}>
                {ep.url.length > 36 ? `${ep.url.slice(0, 36)}…` : ep.url}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-muted">Event ID</span>
          <input
            value={eventId}
            onChange={(e) => { setEventId(e.target.value); }}
            placeholder="cmw…"
            className={`${inputClass} font-mono text-xs`}
          />
        </label>
        <label className="block">
          <span className="text-xs text-muted">From</span>
          <input type="datetime-local" value={from} onChange={(e) => { setFrom(e.target.value); }} className={inputClass} />
        </label>
        <label className="block">
          <span className="text-xs text-muted">To</span>
          <input type="datetime-local" value={to} onChange={(e) => { setTo(e.target.value); }} className={inputClass} />
        </label>
        <div className="flex items-end">
          {filtersActive && (
            <button
              type="button"
              onClick={() => {
                setStatus("");
                setEventId("");
                setEndpointId("");
                setFrom("");
                setTo("");
              }}
              className="w-full rounded-md border border-border px-3 py-2 text-sm text-muted hover:bg-border/40 hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <ErrorBox message={errorText(error) ?? actionError} />

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-panel" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={filtersActive ? "No deliveries match these filters" : "No deliveries yet"}
          body={
            filtersActive
              ? "Clear the filters or widen the date range."
              : "A delivery is created each time an event matches an endpoint. Send a test event to see one."
          }
          action={
            filtersActive ? undefined : (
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
                        onClick={() => { setSelected(d); }}
                        className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <StatusBadge status={d.status} />
                      </button>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted">{d.attemptCount}</td>
                    <td className="px-4 py-3 text-muted">{d.deadReason ?? (d.replayOfId ? "replay" : "—")}</td>
                    <td className="px-4 py-3">
                      <Link to={`/projects/${projectId}/events/${d.eventId}`} className="font-mono text-xs text-accent hover:underline">
                        {d.eventId.slice(0, 12)}…
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted">{new Date(d.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => { setSelected(d); }}
                          className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-border/50 hover:text-white"
                        >
                          Inspect
                        </button>
                        {d.status === "dead" && (
                          <ConfirmButton
                            label="Replay"
                            confirmLabel="Replay now"
                            disabled={replayOne.isPending}
                            onConfirm={() => { replayOne.mutate(d.id); }}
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
                onClick={() => { void fetchNextPage(); }}
                disabled={isFetchingNextPage}
                className="rounded-md border border-border px-4 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
              >
                {isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}

      {/* Bulk replay (item 6): preview first, then confirm with the cap shown. */}
      <ConfirmDialog
        open={bulkPreview !== null}
        title="Replay dead deliveries?"
        confirmLabel={`Replay ${String(bulkPreview?.willReplay ?? 0)} deliveries`}
        busy={replayDeadRun.isPending}
        onClose={() => { setBulkPreview(null); }}
        onConfirm={() => {
          if (!bulkPreview) return;
          replayDeadRun.mutate(bulkPreview.endpointId, {
            onSettled: () => { setBulkPreview(null); },
          });
        }}
      >
        {bulkPreview?.matched === 0 && (
          <p>No dead deliveries for this endpoint. Nothing to replay.</p>
        )}
        {bulkPreview && bulkPreview.matched > 0 && (
          <>
            <p>
              <span className="font-semibold text-white">{String(bulkPreview.matched)}</span> dead
              deliveries match this endpoint.
              {bulkPreview.matched > bulkPreview.limit
                ? ` Only the oldest ${String(bulkPreview.limit)} will be replayed per request; run it again for the rest.`
                : " All of them will be replayed, oldest first."}
            </p>
            <p className="text-muted">
              Each replay is a new delivery. Originals stay dead as a record. Your receiver will
              get these again, so make sure it is ready to handle duplicates.
            </p>
          </>
        )}
      </ConfirmDialog>

      <Drawer
        open={selected !== null}
        title={selected ? `Delivery ${selected.id.slice(0, 12)}…` : ""}
        onClose={() => { setSelected(null); }}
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