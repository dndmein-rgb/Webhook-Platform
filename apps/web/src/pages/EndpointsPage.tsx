import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Endpoint } from "../api/types";
import CodeTabs from "../components/CodeTabs";
import ConfirmDialog from "../components/ConfirmDialog";
import Drawer from "../components/Drawer";
import EmptyState from "../components/EmptyState";
import EndpointHealth from "../components/EndpointHealth";
import ErrorBox from "../components/ErrorBox";
import FormField, { inputClass } from "../components/FormField";
import Modal from "../components/Modal";
import SecretOnce from "../components/SecretOnce";
import StatusBadge from "../components/StatusBadge";
import { useSendTestEvent } from "../hooks/useConnect";
import { useEndpointMutations, useEndpoints } from "../hooks/useEndpoints";
import { fmtMs } from "../lib/format";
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

function parseTypes(raw: string): string[] {
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

export default function EndpointsPage() {
  const { projectId = "" } = useParams();
  const { data, isLoading, error } = useEndpoints(projectId);
  const { create, update, pause, resume, rotate, remove } = useEndpointMutations(projectId);
  const test = useSendTestEvent(projectId);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Endpoint | null>(null);
  const [toDelete, setToDelete] = useState<Endpoint | null>(null);
  const [toRotate, setToRotate] = useState<Endpoint | null>(null);
  const [integration, setIntegration] = useState<Endpoint | null>(null);
  const [secret, setSecret] = useState<{ title: string; value: string; note?: string } | null>(null);

  const [form, setForm] = useState({ url: "", eventTypes: "*", timeoutMs: 10_000, rateLimit: "" });

  const endpoints = data?.data ?? [];
  const actionError = errorText(
    pause.error ?? resume.error ?? rotate.error ?? remove.error ?? update.error,
  );

  function openCreate(): void {
    setForm({ url: "", eventTypes: "*", timeoutMs: 10_000, rateLimit: "" });
    create.reset();
    setCreating(true);
  }

  function openEdit(ep: Endpoint): void {
    setForm({
      url: ep.url,
      eventTypes: ep.eventTypes.join(", "),
      timeoutMs: ep.timeoutMs,
      rateLimit: ep.rateLimitPerMin ? String(ep.rateLimitPerMin) : "",
    });
    update.reset();
    setEditing(ep);
  }

  function payloadFromForm() {
    return {
      url: form.url.trim(),
      eventTypes: parseTypes(form.eventTypes),
      timeoutMs: form.timeoutMs,
      rateLimitPerMin: form.rateLimit ? Number(form.rateLimit) : null,
    };
  }

  async function onCreate(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const created = await create.mutateAsync(payloadFromForm());
    setCreating(false);
    setSecret({
      title: "Endpoint created",
      value: created.signingSecret,
      note: "Store this in your app as WEBHOOK_SECRET. If you lose it, use Rotate secret.",
    });
  }

  async function onUpdate(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!editing) return;
    await update.mutateAsync({ id: editing.id, input: payloadFromForm() });
    setEditing(null);
  }

  async function onRotateConfirmed(): Promise<void> {
    if (!toRotate) return;
    const result = await rotate.mutateAsync(toRotate.id);
    setToRotate(null);
    const expires = new Date(result.previousSecretExpiresAt).toLocaleString();
    setSecret({
      title: "Secret rotated",
      value: result.signingSecret,
      note: `Update WEBHOOK_SECRET in your app now. The previous secret keeps working until ${expires} (${String(result.graceHours)}h grace window).`,
    });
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

      <ErrorBox message={errorText(error) ?? actionError ?? errorText(test.error)} />

      {test.data && (
        <div className="flex items-center justify-between rounded-lg border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">
          <span>Test event accepted. Confirm it arrived on the Connect page.</span>
          <Link to={`/projects/${projectId}/connect`} className="font-medium underline">
            View delivery
          </Link>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-panel" />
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
                <th className="px-4 py-3 font-medium">Endpoint</th>
                <th className="px-4 py-3 font-medium">Subscribes to</th>
                <th className="px-4 py-3 font-medium">Health</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border align-top">
              {endpoints.map((ep) => {
                const gets = receivesEvent(ep.eventTypes, TEST_EVENT_TYPE);
                return (
                  <tr key={ep.id} className="hover:bg-border/20">
                    <td className="max-w-xs px-4 py-3">
                      <div className="truncate font-mono text-xs">{ep.url}</div>
                      <div className="mt-0.5 text-xs text-muted">timeout {fmtMs(ep.timeoutMs)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-muted">{ep.eventTypes.join(", ")}</div>
                      <div className={`mt-1 text-xs ${gets ? "text-ok" : "text-amber-300"}`}>
                        {gets ? "receives test.ping" : "does not receive test.ping"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <EndpointHealth projectId={projectId} endpointId={ep.id} status={ep.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ep.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1">
                        {ep.status === "user_paused" ? (
                          <button
                            type="button"
                            onClick={() => {
                              resume.mutate(ep.id);
                            }}
                            disabled={resume.isPending}
                            className="rounded-md px-2.5 py-1.5 text-sm hover:bg-border/40"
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
                            className="rounded-md px-2.5 py-1.5 text-sm hover:bg-border/40"
                          >
                            Pause
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            openEdit(ep);
                          }}
                          className="rounded-md px-2.5 py-1.5 text-sm hover:bg-border/40"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIntegration(ep);
                          }}
                          className="rounded-md px-2.5 py-1.5 text-sm text-accent hover:bg-accent/10"
                        >
                          Verify code
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToRotate(ep);
                          }}
                          className="rounded-md px-2.5 py-1.5 text-sm hover:bg-border/40"
                        >
                          Rotate secret
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToDelete(ep);
                          }}
                          className="rounded-md px-2.5 py-1.5 text-sm text-danger hover:bg-danger/10"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create */}
      <Modal open={creating} title="New endpoint" onClose={() => { setCreating(false); }}>
        <EndpointForm
          form={form}
          setForm={setForm}
          onSubmit={(e) => void onCreate(e).catch(() => undefined)}
          busy={create.isPending}
          error={errorText(create.error)}
          submitLabel="Create endpoint"
        />
      </Modal>

      {/* Edit (item 4) */}
      <Drawer
        open={editing !== null}
        title="Edit endpoint"
        onClose={() => { setEditing(null); }}
      >
        {editing && (
          <div className="space-y-5">
            <p className="text-sm text-muted">
              Changes apply to new deliveries immediately. Deliveries already queued keep their
              original endpoint and send to the URL they were created for only if the URL is
              unchanged.
            </p>
            <EndpointForm
              form={form}
              setForm={setForm}
              onSubmit={(e) => void onUpdate(e).catch(() => undefined)}
              busy={update.isPending}
              error={errorText(update.error)}
              submitLabel="Save changes"
            />
          </div>
        )}
      </Drawer>

      {/* Delete with cost (item 5) */}
      <ConfirmDialog
        open={toDelete !== null}
        title="Delete endpoint?"
        confirmLabel="Delete endpoint and history"
        danger
        busy={remove.isPending}
        onClose={() => { setToDelete(null); }}
        onConfirm={() => {
          if (!toDelete) return;
          remove.mutate(toDelete.id, { onSettled: () => { setToDelete(null); } });
        }}
      >
        <p>
          This permanently deletes <span className="font-mono text-xs">{toDelete?.url}</span>.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Its signing secret stops working immediately.</li>
          <li>All deliveries and attempt history for this endpoint are removed.</li>
          <li>Queued deliveries are cancelled and cannot be recovered.</li>
        </ul>
        <p className="text-muted">
          To stop deliveries without losing history, pause the endpoint instead.
        </p>
      </ConfirmDialog>

      {/* Rotate with grace explanation (item 3) */}
      <ConfirmDialog
        open={toRotate !== null}
        title="Rotate signing secret?"
        confirmLabel="Rotate secret"
        busy={rotate.isPending}
        onClose={() => { setToRotate(null); }}
        onConfirm={() => void onRotateConfirmed().catch(() => undefined)}
      >
        <p>
          Lost your secret, or need to change it? Rotation issues a new secret that you can see
          once.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>The previous secret keeps working for a grace window (24 hours by default).</li>
          <li>Update WEBHOOK_SECRET in your app before the window ends.</li>
          <li>Deliveries signed during the window verify with either secret.</li>
        </ul>
      </ConfirmDialog>

      <Modal
        open={secret !== null}
        title={secret?.title ?? ""}
        onClose={() => { setSecret(null); }}
      >
        {secret && (
          <div className="space-y-4">
            <SecretOnce label="signing secret" value={secret.value} />
            {secret.note && <p className="text-sm text-muted">{secret.note}</p>}
            <button
              type="button"
              onClick={() => { setSecret(null); }}
              className="w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
            >
              I have saved it
            </button>
          </div>
        )}
      </Modal>

      {/* Verify code */}
      <Drawer
        open={integration !== null}
        title="Verify code"
        onClose={() => { setIntegration(null); }}
      >
        {integration && (
          <div className="space-y-6">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Endpoint</p>
              <code className="mt-1 block break-all font-mono text-xs">{integration.url}</code>
            </div>
            <div className="rounded-lg border border-border bg-bg p-4 text-sm text-muted">
              <p>
                Lost your signing secret? It cannot be shown again. Use{" "}
                <span className="text-white">Rotate secret</span> to issue a new one. The old
                secret keeps working during the grace window so your app can switch over without
                dropping deliveries.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIntegration(null);
                  setToRotate(integration);
                }}
                className="mt-3 rounded-md border border-border px-3 py-1.5 text-xs text-white hover:bg-border/40"
              >
                Rotate secret
              </button>
            </div>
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

function EndpointForm({
  form,
  setForm,
  onSubmit,
  busy,
  error,
  submitLabel,
}: {
  form: { url: string; eventTypes: string; timeoutMs: number; rateLimit: string };
  setForm: React.Dispatch<React.SetStateAction<typeof form>>;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  error: string | null;
  submitLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <ErrorBox message={error} />
      <FormField label="URL (https for public hosts)">
        <input
          required
          type="url"
          autoFocus
          value={form.url}
          onChange={(e) => { setForm((f) => ({ ...f, url: e.target.value })); }}
          placeholder="https://your-app.example.com/api/webhooks/platform"
          className={inputClass}
        />
      </FormField>
      <FormField label="Event types (comma separated)">
        <input
          required
          value={form.eventTypes}
          onChange={(e) => { setForm((f) => ({ ...f, eventTypes: e.target.value })); }}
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
            value={form.timeoutMs}
            onChange={(e) => { setForm((f) => ({ ...f, timeoutMs: Number(e.target.value) })); }}
            className={inputClass}
          />
        </FormField>
        <FormField label="Rate limit / min">
          <input
            type="number"
            min={1}
            max={100000}
            value={form.rateLimit}
            placeholder="none"
            onChange={(e) => { setForm((f) => ({ ...f, rateLimit: e.target.value })); }}
            className={inputClass}
          />
        </FormField>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
      >
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}