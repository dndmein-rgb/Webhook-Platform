import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Endpoint } from "../api/types";
import CodeTabs from "../components/CodeTabs";
import ConfirmButton from "../components/ConfirmButton";
import Drawer from "../components/Drawer";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import FormField, { inputClass } from "../components/FormField";
import Modal from "../components/Modal";
import SecretOnce from "../components/SecretOnce";
import StatusBadge from "../components/StatusBadge";
import { useSendTestEvent } from "../hooks/useConnect";
import { useEndpointMutations, useEndpoints } from "../hooks/useEndpoints";
import { verifySnippet } from "../lib/snippets";
import { receivesEvent, TEST_EVENT_TYPE } from "../lib/subscriptions";

function errorText(err: unknown): string | null {
  if (!err) return null;
  if (err instanceof ApiError) {
    return err.code === "no_endpoints"
      ? "No active endpoint receives test.ping. Add * or test.* to an endpoint's event types."
      : err.message;
  }
  return "Something went wrong";
}

const SUBSCRIPTION_HELP =
  "Use * for everything, order.* for order.created and order.paid, or an exact type like test.ping.";

export default function EndpointsPage() {
  const { projectId = "" } = useParams();
  const { data, isLoading, error } = useEndpoints(projectId);
  const { create, pause, resume, rotate, remove } = useEndpointMutations(projectId);
  const test = useSendTestEvent(projectId);

  const [creating, setCreating] = useState(false);
  const [url, setUrl] = useState("");
  const [eventTypes, setEventTypes] = useState("*");
  const [timeoutMs, setTimeoutMs] = useState(10_000);
  const [rateLimit, setRateLimit] = useState("");
  const [secret, setSecret] = useState<{ title: string; value: string } | null>(null);
  const [integration, setIntegration] = useState<Endpoint | null>(null);

  const endpoints = data?.data ?? [];
  const actionError = errorText(pause.error ?? resume.error ?? rotate.error ?? remove.error);
  const testError = errorText(test.error);

  function openCreate(): void {
    setUrl("");
    setEventTypes("*");
    setTimeoutMs(10_000);
    setRateLimit("");
    create.reset();
    setCreating(true);
  }

  async function onCreate(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const created = await create.mutateAsync({
      url: url.trim(),
      eventTypes: eventTypes.split(",").map((s) => s.trim()).filter(Boolean),
      timeoutMs,
      rateLimitPerMin: rateLimit ? Number(rateLimit) : null,
    });
    setCreating(false);
    setSecret({ title: "Endpoint created", value: created.signingSecret });
  }

  async function onRotate(ep: Endpoint): Promise<void> {
    const result = await rotate.mutateAsync(ep.id);
    setSecret({ title: "Secret rotated", value: result.signingSecret });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Endpoints</h1>
          <p className="mt-1 text-sm text-muted">Receivers that get signed webhook deliveries.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={test.isPending || endpoints.length === 0}
            onClick={() => {
              test.mutate();
            }}
            className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
          >
            {test.isPending ? "Sending…" : "Send test event"}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
          >
            New endpoint
          </button>
        </div>
      </header>

      <ErrorBox message={errorText(error) ?? actionError ?? testError} />

      {test.isSuccess && (
        <div className="flex items-center justify-between rounded-lg border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">
          <span>Test event sent. Watch it arrive on the Deliveries page.</span>
          <Link to={`/projects/${projectId}/deliveries`} className="font-medium underline">
            View deliveries
          </Link>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-panel" />
          ))}
        </div>
      ) : endpoints.length === 0 ? (
        <EmptyState
          title="No endpoints yet"
          body="An endpoint is a URL in your app that receives signed webhooks. Add one, then send a test event."
          action={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={openCreate}
                className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
              >
                Add endpoint
              </button>
              <Link
                to={`/projects/${projectId}/connect`}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
              >
                Open connect guide
              </Link>
            </div>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-panel">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">URL</th>
                <th className="px-4 py-3 font-medium">Subscribes to</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {endpoints.map((ep) => {
                const gets = receivesEvent(ep.eventTypes, TEST_EVENT_TYPE);
                return (
                  <tr key={ep.id} className="hover:bg-border/20">
                    <td className="max-w-xs px-4 py-3">
                      <div className="truncate font-mono text-xs">{ep.url}</div>
                      <div className="mt-0.5 text-xs text-muted">timeout {ep.timeoutMs} ms</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-muted">{ep.eventTypes.join(", ")}</div>
                      <div
                        className={`mt-1 text-xs ${gets ? "text-ok" : "text-amber-300"}`}
                      >
                        {gets ? "receives test.ping" : "does not receive test.ping"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ep.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {ep.status === "user_paused" ? (
                          <button
                            type="button"
                            onClick={() => {
                              resume.mutate(ep.id);
                            }}
                            disabled={resume.isPending}
                            className="rounded-md px-3 py-1.5 text-sm hover:bg-border/40"
                          >
                            Resume
                          </button>
                        ) : ep.status === "active" ? (
                          <button
                            type="button"
                            onClick={() => {
                              pause.mutate(ep.id);
                            }}
                            disabled={pause.isPending}
                            className="rounded-md px-3 py-1.5 text-sm hover:bg-border/40"
                          >
                            Pause
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setIntegration(ep);
                          }}
                          className="rounded-md px-3 py-1.5 text-sm text-accent hover:bg-accent/10"
                        >
                          Verify code
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onRotate(ep).catch(() => undefined);
                          }}
                          disabled={rotate.isPending}
                          className="rounded-md px-3 py-1.5 text-sm hover:bg-border/40"
                        >
                          Rotate secret
                        </button>
                        <ConfirmButton
                          label="Delete"
                          confirmLabel="Delete forever"
                          disabled={remove.isPending}
                          onConfirm={() => {
                            remove.mutate(ep.id);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={creating}
        title="New endpoint"
        onClose={() => {
          setCreating(false);
        }}
      >
        <form onSubmit={(e) => void onCreate(e).catch(() => undefined)} className="space-y-4">
          <ErrorBox message={errorText(create.error)} />

          <FormField label="URL (https for public hosts)">
            <input
              required
              type="url"
              autoFocus
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
              }}
              placeholder="https://your-app.example.com/api/webhooks/platform"
              className={inputClass}
            />
          </FormField>

          <FormField label="Event types (comma separated)">
            <input
              required
              value={eventTypes}
              onChange={(e) => {
                setEventTypes(e.target.value);
              }}
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-muted">{SUBSCRIPTION_HELP}</span>
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Timeout (ms)">
              <input
                type="number"
                min={1000}
                max={30000}
                value={timeoutMs}
                onChange={(e) => {
                  setTimeoutMs(Number(e.target.value));
                }}
                className={inputClass}
              />
            </FormField>
            <FormField label="Rate limit / min">
              <input
                type="number"
                min={1}
                max={100000}
                value={rateLimit}
                placeholder="none"
                onChange={(e) => {
                  setRateLimit(e.target.value);
                }}
                className={inputClass}
              />
            </FormField>
          </div>

          <button
            type="submit"
            disabled={create.isPending}
            className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {create.isPending ? "Creating…" : "Create endpoint"}
          </button>
        </form>
      </Modal>

      <Modal
        open={secret !== null}
        title={secret?.title ?? ""}
        onClose={() => {
          setSecret(null);
        }}
      >
        {secret && <SecretOnce label="signing secret" value={secret.value} />}
        <button
          type="button"
          onClick={() => {
            setSecret(null);
          }}
          className="mt-4 w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
        >
          I have saved it
        </button>
      </Modal>

      <Drawer
        open={integration !== null}
        title="Verify code"
        onClose={() => {
          setIntegration(null);
        }}
      >
        {integration && (
          <div className="space-y-6">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Endpoint</p>
              <code className="mt-1 block break-all font-mono text-xs">{integration.url}</code>
            </div>
            <p className="text-sm text-muted">
              Set <code className="font-mono">WEBHOOK_SECRET</code> in your app to this endpoint's
              signing secret. The secret is shown only once. If you lost it, use{" "}
              <span className="text-white">Rotate secret</span>. The old secret stays valid during
              the grace window.
            </p>
            <CodeTabs
              tabs={[
                { label: "Node / TypeScript", code: verifySnippet("typescript") },
                { label: "Python", code: verifySnippet("python") },
              ]}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}