import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { sendEvent, type EventFilters } from "../api/events";
import type { EventRecord } from "../api/types";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FormField } from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useSendTestEvent } from "../hooks/useConnect";
import { useEvents } from "../hooks/useEvents";
import { localToIso } from "../lib/format";

const DEFAULT_PAYLOAD = '{\n  "orderId": "ord_123"\n}';

interface SentState {
  id: string;
  replayed: boolean;
}

function messageOf(err: unknown): string | null {
  if (!err) return null;
  if (err instanceof ApiError) {
    return err.code === "no_endpoints"
      ? "No active endpoint receives test.ping yet. Add an endpoint first."
      : err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}

export default function EventsPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const qc = useQueryClient();

  const [typeFilter, setTypeFilter] = useState<string>("");
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");

  const fromIso = localToIso(from);
  const toIso = localToIso(to);
  const typeValue = typeFilter.trim() || undefined;
  const filtersActive = [typeValue, fromIso, toIso].some((v) => v !== undefined && v !== "");

  const filters: EventFilters = { type: typeValue, from: fromIso, to: toIso };

  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useEvents(
    projectId,
    filters,
  );
  const test = useSendTestEvent(projectId);

  const [open, setOpen] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string>("");
  const [type, setType] = useState<string>("order.created");
  const [payloadText, setPayloadText] = useState<string>(DEFAULT_PAYLOAD);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<SentState | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const events: EventRecord[] = data?.pages.flatMap((p) => p.data) ?? [];

  const openSend = (): void => {
    setFormError(null);
    setSent(null);
    setOpen(true);
  };

  const closeSend = (): void => {
    setOpen(false);
    setApiKey("");
    setFormError(null);
    setSent(null);
  };

  const onSend = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setFormError(null);

    let payload: unknown;
    try {
      payload = JSON.parse(payloadText) as unknown;
    } catch {
      setFormError("Payload must be valid JSON.");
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
      setFormError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const clearFilters = (): void => {
    setTypeFilter("");
    setFrom("");
    setTo("");
  };

  const fieldClass =
    "h-9 rounded-xl border border-border bg-black/30 px-3 text-xs text-fg outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/20";

  return (
    <>
      <PageHeader
        title="Events"
        description="Payloads your app has sent. Each event fans out to every endpoint that subscribes to its type."
        actions={
          <>
            <Button
              variant="secondary"
              loading={test.isPending}
              onClick={() => {
                test.mutate();
              }}
            >
              Send test.ping
            </Button>
            <Button onClick={openSend}>+ Send event</Button>
          </>
        }
      />

      <ErrorBanner message={messageOf(error) ?? messageOf(test.error)} />

      <div className="glass mb-5 flex flex-wrap items-center gap-3 p-3">
        <Input
          placeholder="Filter by type, e.g. order."
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
          }}
          className="h-9 max-w-xs text-xs"
        />
        <input
          type="datetime-local"
          aria-label="From"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
          }}
          className={fieldClass}
        />
        <input
          type="datetime-local"
          aria-label="To"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
          }}
          className={fieldClass}
        />
        {filtersActive ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon="⚡"
          title={filtersActive ? "No events match these filters" : "No events yet"}
          body={
            filtersActive
              ? "Try a broader type or date range."
              : "Send a test event or ingest from your backend to see events here."
          }
          action={
            filtersActive ? undefined : (
              <Link
                to={`/projects/${projectId}/connect`}
                className="text-sm font-medium text-accent hover:underline"
              >
                Open the setup guide →
              </Link>
            )
          }
        />
      ) : (
        <div className="glass overflow-hidden">
          <ul className="divide-y divide-border">
            {events.map((ev) => (
              <li key={ev.id}>
                <Link
                  to={`/projects/${projectId}/events/${ev.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <p className="mono truncate text-sm text-fg">{ev.type}</p>
                    <p className="mono mt-0.5 truncate text-[11px] text-muted">{ev.id}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <span className="whitespace-nowrap text-xs text-muted">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                    <span className="text-xs text-accent">Details →</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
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

      <Modal open={open} title="Send event" onClose={closeSend}>
        {sent ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">
              Event accepted{sent.replayed ? " (idempotent replay)" : ""}.
            </div>
            <p className="mono break-all text-xs text-muted">{sent.id}</p>
            <div className="flex gap-2">
              <Link
                to={`/projects/${projectId}/events/${sent.id}`}
                onClick={closeSend}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-accent to-accent-strong text-sm font-medium text-white"
              >
                View event
              </Link>
              <Button variant="secondary" onClick={closeSend}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              void onSend(e);
            }}
            className="space-y-5"
          >
            <ErrorBanner message={formError} />
            <FormField
              label="API key"
              hint="A project key with events:write. Used once and never stored."
            >
              <Input
                type="password"
                required
                autoComplete="off"
                value={apiKey}
                placeholder="whk_live_…"
                onChange={(e) => {
                  setApiKey(e.target.value);
                }}
              />
            </FormField>
            <FormField label="Event type">
              <Input
                required
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                }}
                className="mono text-xs"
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
                className="mono w-full rounded-xl border border-border bg-black/30 p-3 text-xs leading-relaxed text-fg outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/20"
              />
            </FormField>
            <Button
              type="submit"
              className="w-full"
              loading={busy}
              disabled={apiKey.trim() === "" || type.trim() === ""}
            >
              Send event
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
