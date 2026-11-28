import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { sendEvent } from "../api/events";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import FormField, { inputClass } from "../components/FormField";
import Modal from "../components/Modal";
import { useSendTestEvent } from "../hooks/useConnect";
import { useEvents } from "../hooks/useEvents";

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
  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useEvents(projectId);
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
      payload = JSON.parse(payloadText);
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

  const sendTestButton = (
    <button
      type="button"
      disabled={test.isPending}
      onClick={() => {
        test.mutate();
      }}
      className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
    >
      {test.isPending ? "Sending…" : "Send test event"}
    </button>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Events</h1>
          <p className="mt-1 text-sm text-muted">Everything ingested into this project.</p>
        </div>
        <div className="flex gap-2">
          {sendTestButton}
          <button
            type="button"
            onClick={() => {
              setSendOpen(true);
            }}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
          >
            Send event
          </button>
        </div>
      </header>

      <ErrorBox message={errorText(error) ?? errorText(test.error)} />

      {test.isSuccess && (
        <div className="flex items-center justify-between rounded-lg border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">
          <span>Test event created. It appears below.</span>
          <Link to={`/projects/${projectId}/deliveries`} className="font-medium underline">
            View deliveries
          </Link>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-panel" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No events yet"
          body="Events are what your app sends to the platform. Send a test event to try it, or connect your backend with an API key."
          action={
            <div className="flex gap-2">
              {sendTestButton}
              <Link
                to={`/projects/${projectId}/connect`}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
              >
                Connect your app
              </Link>
            </div>
          }
        />
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-panel">
            {events.map((ev) => (
              <li key={ev.id}>
                <Link
                  to={`/projects/${projectId}/events/${ev.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-border/30"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-sm">{ev.type}</div>
                    <div className="mt-0.5 font-mono text-xs text-muted">{ev.id}</div>
                  </div>
                  <div className="shrink-0 text-xs text-muted">
                    {new Date(ev.createdAt).toLocaleString()}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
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

      <Modal open={sendOpen} title="Send event" onClose={closeSend}>
        {sent ? (
          <div className="space-y-4">
            <p className="text-sm">
              Event accepted <span className="font-mono text-xs">{sent.id}</span>
              {sent.replayed && " (replayed: same idempotency key)"}.
            </p>
            <button
              type="button"
              onClick={closeSend}
              className="w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void onSend(e)} className="space-y-4">
            <ErrorBox message={sendError} />
            <FormField label="API key (events:write)">
              <input
                type="password"
                required
                autoComplete="off"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                }}
                placeholder="whk_live_…"
                className={inputClass}
              />
            </FormField>
            <FormField label="Event type">
              <input
                required
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                }}
                className={inputClass}
              />
            </FormField>
            <FormField label="Payload (JSON)">
              <textarea
                required
                rows={6}
                value={payloadText}
                onChange={(e) => {
                  setPayloadText(e.target.value);
                }}
                className={`${inputClass} font-mono text-xs`}
              />
            </FormField>
            <p className="text-xs text-muted">
              The API key stays in memory and is cleared when this dialog closes.
            </p>
            <button
              type="submit"
              disabled={busy || apiKey.trim() === "" || type.trim() === ""}
              className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send event"}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}