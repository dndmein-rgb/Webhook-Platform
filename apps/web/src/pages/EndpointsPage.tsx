import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Endpoint } from "../api/types";
import CodeTabs from "../components/CodeTabs";
import ConfirmDialog from "../components/ConfirmDialog";
import Drawer from "../components/Drawer";
import EmptyState from "../components/EmptyState";
import EndpointHealth from "../components/EndpointHealth";
import ErrorBox from "../components/ErrorBox";
import FormField from "../components/FormField";
import { Icons } from "../components/Icons";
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
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

interface EndpointFormState  {
  url: string;
  eventTypes: string;
  timeoutMs: number;
  rateLimit: string;
};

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
  const [secret, setSecret] = useState<{ title: string; value: string; note?: string } | null>(
    null,
  );

  const [form, setForm] = useState<EndpointFormState>({
    url: "",
    eventTypes: "*",
    timeoutMs: 10_000,
    rateLimit: "",
  });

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
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="ui-page-title">Endpoints</h1>
          <p className="ui-page-desc">Receivers that get signed webhook deliveries.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={test.isPending || endpoints.length === 0}
            onClick={() => {
              test.mutate();
            }}
            className="ui-btn-secondary"
          >
            {test.isPending ? "Sending…" : "Send test event"}
          </button>
          <button type="button" onClick={openCreate} className="ui-btn-primary">
            <Icons.plus size={14} />
            New endpoint
          </button>
        </div>
      </header>

      <ErrorBox message={errorText(error) ?? actionError ?? errorText(test.error)} />

      {test.data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ok/30 bg-ok-muted px-4 py-3 text-sm text-ok">
          <span>Test event accepted. Confirm it arrived on the Connect page.</span>
          <Link to={`/projects/${projectId}/connect`} className="font-medium underline">
            View delivery
          </Link>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="ui-skeleton h-20" />
          ))}
        </div>
      ) : endpoints.length === 0 ? (
        <EmptyState
          title="No endpoints yet"
          body="An endpoint is a URL in your app that receives signed webhooks. Add one, then send a test event."
          icon={<Icons.endpoint size={20} />}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={openCreate} className="ui-btn-primary">
                <Icons.plus size={14} />
                Add endpoint
              </button>
              <Link to={`/projects/${projectId}/connect`} className="ui-btn-secondary">
                Open connect guide
              </Link>
            </div>
          }
        />
      ) : (
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Endpoint</th>
                <th>Subscribes to</th>
                <th>Health</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map((ep) => {
                const gets = receivesEvent(ep.eventTypes, TEST_EVENT_TYPE);
                return (
                  <tr key={ep.id}>
                    <td className="max-w-xs align-top">
                      <div className="ui-mono truncate text-xs text-fg">{ep.url}</div>
                      <div className="mt-0.5 text-xs text-muted">timeout {fmtMs(ep.timeoutMs)}</div>
                    </td>
                    <td className="align-top">
                      <div className="ui-mono text-xs text-fg-secondary">
                        {ep.eventTypes.join(", ")}
                      </div>
                      <div className={`mt-1 text-xs ${gets ? "text-ok" : "text-warn"}`}>
                        {gets ? "receives test.ping" : "does not receive test.ping"}
                      </div>
                    </td>
                    <td className="align-top">
                      <EndpointHealth
                        projectId={projectId}
                        endpointId={ep.id}
                        status={ep.status}
                      />
                    </td>
                    <td className="align-top">
                      <StatusBadge status={ep.status} />
                    </td>
                    <td className="align-top">
                      <div className="flex flex-wrap justify-end gap-1">
                        {ep.status === "user_paused" ? (
                          <button
                            type="button"
                            onClick={() => {
                              resume.mutate(ep.id);
                            }}
                            disabled={resume.isPending}
                            className="ui-btn-ghost px-2 py-1 text-xs"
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
                            className="ui-btn-ghost px-2 py-1 text-xs"
                          >
                            Pause
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            openEdit(ep);
                          }}
                          className="ui-btn-ghost px-2 py-1 text-xs"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIntegration(ep);
                          }}
                          className="ui-btn-ghost px-2 py-1 text-xs text-accent"
                        >
                          Verify code
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToRotate(ep);
                          }}
                          className="ui-btn-ghost px-2 py-1 text-xs"
                        >
                          Rotate secret
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToDelete(ep);
                          }}
                          className="ui-btn-ghost px-2 py-1 text-xs text-danger"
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

      <Modal
        open={creating}
        title="New endpoint"
        onClose={() => {
          setCreating(false);
        }}
        wide
      >
        <EndpointForm
          form={form}
          setForm={setForm}
          onSubmit={(e) => {
            void onCreate(e).catch(() => undefined);
          }}
          busy={create.isPending}
          error={errorText(create.error)}
          submitLabel="Create endpoint"
        />
      </Modal>

      <Drawer
        open={editing !== null}
        title="Edit endpoint"
        onClose={() => {
          setEditing(null);
        }}
      >
        {editing ? (
          <div className="space-y-5">
            <p className="text-sm text-muted">
              Changes apply to new deliveries immediately. Deliveries already queued keep their
              original endpoint and send to the URL they were created for only if the URL is
              unchanged.
            </p>
            <EndpointForm
              form={form}
              setForm={setForm}
              onSubmit={(e) => {
                void onUpdate(e).catch(() => undefined);
              }}
              busy={update.isPending}
              error={errorText(update.error)}
              submitLabel="Save changes"
            />
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete endpoint?"
        confirmLabel="Delete endpoint and history"
        danger
        busy={remove.isPending}
        onClose={() => {
          setToDelete(null);
        }}
        onConfirm={() => {
          if (!toDelete) return;
          remove.mutate(toDelete.id, {
            onSettled: () => {
              setToDelete(null);
            },
          });
        }}
      >
        <p>
          This permanently deletes{" "}
          <span className="ui-mono text-xs text-fg">{toDelete?.url}</span>.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Its signing secret stops working immediately.</li>
          <li>All deliveries and attempt history for this endpoint are removed.</li>
          <li>Queued deliveries are cancelled and cannot be recovered.</li>
        </ul>
        <p className="text-muted">To stop deliveries without losing history, pause the endpoint instead.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={toRotate !== null}
        title="Rotate signing secret?"
        confirmLabel="Rotate secret"
        busy={rotate.isPending}
        onClose={() => {
          setToRotate(null);
        }}
        onConfirm={() => {
          void onRotateConfirmed().catch(() => undefined);
        }}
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
        onClose={() => {
          setSecret(null);
        }}
      >
        {secret ? (
          <div className="space-y-4">
            <SecretOnce label="signing secret" value={secret.value} />
            {secret.note ? <p className="text-sm text-muted">{secret.note}</p> : null}
            <button
              type="button"
              onClick={() => {
                setSecret(null);
              }}
              className="ui-btn-secondary w-full"
            >
              I have saved it
            </button>
          </div>
        ) : null}
      </Modal>

      <Drawer
        open={integration !== null}
        title="Verify code"
        onClose={() => {
          setIntegration(null);
        }}
      >
        {integration ? (
          <div className="space-y-6">
            <div>
              <p className="ui-section-label">Endpoint</p>
              <code className="ui-mono mt-1 block break-all text-xs text-fg">{integration.url}</code>
            </div>
            <div className="rounded-lg border border-border bg-bg p-4 text-sm text-muted">
              <p>
                Lost your signing secret? It cannot be shown again. Use{" "}
                <span className="text-fg">Rotate secret</span> to issue a new one. The old secret
                keeps working during the grace window so your app can switch over without dropping
                deliveries.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIntegration(null);
                  setToRotate(integration);
                }}
                className="ui-btn-secondary mt-3 text-xs"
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
        ) : null}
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
  form: EndpointFormState;
  setForm: Dispatch<SetStateAction<EndpointFormState>>;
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
          onChange={(e) => {
            setForm((f) => ({ ...f, url: e.target.value }));
          }}
          placeholder="https://your-app.example.com/api/webhooks/platform"
          className="ui-input"
        />
      </FormField>
      <FormField label="Event types (comma separated)" hint={SUBSCRIPTION_HELP}>
        <input
          required
          value={form.eventTypes}
          onChange={(e) => {
            setForm((f) => ({ ...f, eventTypes: e.target.value }));
          }}
          className="ui-input ui-mono text-xs"
        />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Timeout (ms)">
          <input
            type="number"
            min={1000}
            max={30000}
            value={form.timeoutMs}
            onChange={(e) => {
              setForm((f) => ({ ...f, timeoutMs: Number(e.target.value) }));
            }}
            className="ui-input"
          />
        </FormField>
        <FormField label="Rate limit / min">
          <input
            type="number"
            min={1}
            max={100000}
            value={form.rateLimit}
            placeholder="none"
            onChange={(e) => {
              setForm((f) => ({ ...f, rateLimit: e.target.value }));
            }}
            className="ui-input"
          />
        </FormField>
      </div>
      <button type="submit" disabled={busy} className="ui-btn-primary w-full">
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}