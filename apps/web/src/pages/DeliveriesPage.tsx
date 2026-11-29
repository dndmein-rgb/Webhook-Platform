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
import { Icons } from "../components/Icons";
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
  const [bulkPreview, setBulkPreview] = useState<{
    endpointId: string;
    matched: number;
    willReplay: number;
    limit: number;
  } | null>(null);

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
  const actionError = errorText(
    replayOne.error ?? replayEvent.error ?? replayDeadRun.error ?? replayDeadPreview.error,
  );

  async function openBulkPreview(): Promise<void> {
    if (!endpointId) return;
    const p = await replayDeadPreview.mutateAsync(endpointId);
    setBulkPreview({
      endpointId,
      matched: p.matched,
      willReplay: p.willReplay,
      limit: p.limit,
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="ui-page-title">Deliveries</h1>
          <p className="ui-page-desc">Every attempt to send an event to an endpoint.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {endpointId ? (
            <button
              type="button"
              onClick={() => {
                void openBulkPreview().catch(() => undefined);
              }}
              disabled={replayDeadPreview.isPending}
              className="ui-btn-secondary"
            >
              {replayDeadPreview.isPending ? "Checking…" : "Replay dead for endpoint"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            className="ui-btn-secondary"
          >
            <Icons.refresh size={14} />
            Refresh
          </button>
        </div>
      </header>

      <div className="ui-card grid grid-cols-1 gap-3 p-3 md:grid-cols-6">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-muted">Status</span>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | DeliveryStatus);
            }}
            className="ui-input"
          >
            {STATUSES.map((s) => (
              <option key={s || "all"} value={s}>
                {s === "" ? "All statuses" : s.replace("_", " ")}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-muted">Endpoint</span>
          <select
            value={endpointId}
            onChange={(e) => {
              setEndpointId(e.target.value);
            }}
            className="ui-input"
          >
            <option value="">All endpoints</option>
            {(endpoints.data?.data ?? []).map((ep) => (
              <option key={ep.id} value={ep.id}>
                {ep.url.length > 36 ? `${ep.url.slice(0, 36)}…` : ep.url}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-muted">Event ID</span>
          <input
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value);
            }}
            placeholder="cmw…"
            className="ui-input ui-mono text-xs"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-muted">From</span>
          <input
            type="datetime-local"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
            }}
            className="ui-input"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-muted">To</span>
          <input
            type="datetime-local"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
            }}
            className="ui-input"
          />
        </label>
        <div className="flex items-end">
          {filtersActive ? (
            <button
              type="button"
              onClick={() => {
                setStatus("");
                setEventId("");
                setEndpointId("");
                setFrom("");
                setTo("");
              }}
              className="ui-btn-secondary w-full"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      <ErrorBox message={errorText(error) ?? actionError} />

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ui-skeleton h-12" />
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
          icon={<Icons.delivery size={20} />}
          action={
            filtersActive ? undefined : (
              <Link to={`/projects/${projectId}/connect`} className="ui-btn-primary">
                Send a test event
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Attempts</th>
                  <th>Reason</th>
                  <th>Event</th>
                  <th>Created</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>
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
                    <td className="tabular-nums text-fg-secondary">{d.attemptCount}</td>
                    <td className="text-muted">
                      {d.deadReason ?? (d.replayOfId ? "replay" : "—")}
                    </td>
                    <td>
                      <Link
                        to={`/projects/${projectId}/events/${d.eventId}`}
                        className="ui-mono text-xs text-accent hover:underline"
                      >
                        {d.eventId.slice(0, 12)}…
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-muted">
                      {new Date(d.createdAt).toLocaleString()}
                    </td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(d);
                          }}
                          className="ui-btn-ghost px-2 py-1 text-xs"
                        >
                          Inspect
                        </button>
                        {d.status === "dead" ? (
                          <ConfirmButton
                            label="Replay"
                            confirmLabel="Replay now"
                            disabled={replayOne.isPending}
                            danger={false}
                            onConfirm={() => {
                              replayOne.mutate(d.id);
                            }}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hasNextPage ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  void fetchNextPage();
                }}
                disabled={isFetchingNextPage}
                className="ui-btn-secondary"
              >
                {isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={bulkPreview !== null}
        title="Replay dead deliveries?"
        confirmLabel={`Replay ${String(bulkPreview?.willReplay ?? 0)} deliveries`}
        busy={replayDeadRun.isPending}
        onClose={() => {
          setBulkPreview(null);
        }}
        onConfirm={() => {
          if (!bulkPreview) return;
          replayDeadRun.mutate(bulkPreview.endpointId, {
            onSettled: () => {
              setBulkPreview(null);
            },
          });
        }}
      >
        {bulkPreview?.matched === 0 && (
          <p>No dead deliveries for this endpoint. Nothing to replay.</p>
        )}
        {bulkPreview && bulkPreview.matched > 0 && (
          <>
            <p>
              <span className="font-semibold text-fg">{String(bulkPreview.matched)}</span> dead
              deliveries match this endpoint.
              {bulkPreview.matched > bulkPreview.limit
                ? ` Only the oldest ${String(bulkPreview.limit)} will be replayed per request; run it again for the rest.`
                : " All of them will be replayed, oldest first."}
            </p>
            <p className="text-muted">
              Each replay is a new delivery. Originals stay dead as a record. Your receiver will get
              these again, so make sure it is ready to handle duplicates.
            </p>
          </>
        )}
      </ConfirmDialog>

      <Drawer
        open={selected !== null}
        title={selected ? `Delivery ${selected.id.slice(0, 12)}…` : ""}
        onClose={() => {
          setSelected(null);
        }}
      >
        {selected ? (
          <DeliveryAttemptsView
            delivery={selected}
            attempts={attempts.data?.data}
            loading={attempts.isLoading}
            error={attempts.error}
          />
        ) : null}
      </Drawer>
    </div>
  );
}