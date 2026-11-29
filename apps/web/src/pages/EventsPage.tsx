import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { sendEvent, type EventFilters } from "../api/events";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import FormField from "../components/FormField";
import { Icons } from "../components/Icons";
import Modal from "../components/Modal";
import { useSendTestEvent } from "../hooks/useConnect";
import { useEvents } from "../hooks/useEvents";
import { localToIso } from "../lib/format";

function errorText(err: unknown): string | null {
  if (!err) return null;
  if (err instanceof ApiError) {
    return err.code === "no_endpoints"
      ? "No active endpoint receives test.ping yet. Add an endpoint first."
      : err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong";
}

export default function EventsPage() {
  const { projectId = "" } = useParams();
  const qc = useQueryClient();

  const [typeFilter, setTypeFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fromIso = localToIso(from);
  const toIso = localToIso(to);
  const typeValue = typeFilter.trim() || undefined;

  const filters: EventFilters = {
    type: typeValue,
    from: fromIso,
    to: toIso,
  };
  const filtersActive = [typeValue, fromIso, toIso].some(Boolean);

  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useEvents(
    projectId,
    filters,
  );
  const test = useSendTestEvent(projectId);

  const [sendOpen, setSendOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [type, setType] = useState("order.created");
  const [payloadText, setPayloadText] = useState('{\n  "orderId": "ord_123"\n}');
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ id: string; replayed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const events = data?.pages.flatMap((p) => p.data) ?? [];

  async function onSend(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setSendError(null);

    let payload: unknown;
    try {
      payload = JSON.parse(payloadText) as unknown;
    } catch {
      setSendError("Payload must be valid JSON");
      return;
    }

    setBusy(true);
    try {
      const res = await sendEvent(projectId, apiKey.trim(), {
        type: type.trim(),
        payload,
        idempotencyKey: crypto.randomUUID(),
      });
      setSent({ id: res.result.id, replayed: res.replayed });
      await qc.invalidateQueries({ queryKey: ["projects", projectId, "events"] });
    } catch (err: unknown) {
      setSendError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function closeSend(): void {
    setSendOpen(false);
    setApiKey("");
    setSendError(null);
    setSent(null);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="ui-page-title">Events</h1>
          <p className="ui-page-desc">Ingested payloads waiting for fan-out and delivery.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              test.mutate();
            }}
            disabled={test.isPending}
            className="ui-btn-secondary"
          >
            {test.isPending ? "Sending…" : "Send test.ping"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSendError(null);
              setSent(null);
              setSendOpen(true);
            }}
            className="ui-btn-primary"
          >
            <Icons.plus size={14} />
            Send event
          </button>
        </div>
      </header>

      <ErrorBox message={errorText(error) ?? errorText(test.error)} />

      <div className="ui-card grid grid-cols-1 gap-3 p-3 sm:grid-cols-4">
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-[11px] font-medium text-muted">Type</span>
          <input
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
            }}
            placeholder="order.created"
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
        {filtersActive ? (
          <div className="sm:col-span-4">
            <button
              type="button"
              onClick={() => {
                setTypeFilter("");
                setFrom("");
                setTo("");
              }}
              className="ui-btn-secondary"
            >
              Clear filters
            </button>
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ui-skeleton h-12" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title={filtersActive ? "No events match these filters" : "No events yet"}
          body={
            filtersActive
              ? "Try a broader type or date range."
              : "Send a test event or ingest from your backend to populate this list."
          }
          icon={<Icons.event size={20} />}
          action={
            filtersActive ? undefined : (
              <Link to={`/projects/${projectId}/connect`} className="ui-btn-primary">
                Connect & send test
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
                  <th>Type</th>
                  <th>Event ID</th>
                  <th>Created</th>
                  <th className="text-right">Open</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="ui-mono text-xs text-fg">{ev.type}</td>
                    <td className="ui-mono text-xs text-muted">{ev.id}</td>
                    <td className="whitespace-nowrap text-muted">
                      {new Date(ev.createdAt).toLocaleString()}
                    </td>
                    <td className="text-right">
                      <Link
                        to={`/projects/${projectId}/events/${ev.id}`}
                        className="ui-btn-ghost px-2 py-1 text-xs"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasNextPage ? (
            <div className="flex justify-center">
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

      <Modal open={sendOpen} title="Send event" onClose={closeSend} wide>
        {sent ? (
          <div className="space-y-3">
            <p className="text-sm text-ok">
              Event accepted{sent.replayed ? " (idempotent replay)" : ""}.
            </p>
            <p className="ui-mono text-xs text-muted">{sent.id}</p>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/projects/${projectId}/events/${sent.id}`}
                className="ui-btn-primary inline-flex"
                onClick={closeSend}
              >
                View event
              </Link>
              <button type="button" onClick={closeSend} className="ui-btn-secondary">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              void onSend(e);
            }}
            className="space-y-4"
          >
            <ErrorBox message={sendError} />
            <FormField label="API key" hint="A project key with events:write. Not stored.">
              <input
                type="password"
                required
                autoComplete="off"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                }}
                placeholder="whk_live_…"
                className="ui-input ui-mono text-xs"
              />
            </FormField>
            <FormField label="Type">
              <input
                required
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                }}
                className="ui-input ui-mono text-xs"
              />
            </FormField>
            <FormField label="Payload (JSON)">
              <textarea
                required
                rows={8}
                value={payloadText}
                onChange={(e) => {
                  setPayloadText(e.target.value);
                }}
                className="ui-input ui-mono text-xs leading-relaxed"
              />
            </FormField>
            <p className="text-xs text-muted">
              The API key stays in memory and is cleared when this dialog closes.
            </p>
            <button
              type="submit"
              disabled={busy || apiKey.trim() === "" || type.trim() === ""}
              className="ui-btn-primary w-full"
            >
              {busy ? "Sending…" : "Send"}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}