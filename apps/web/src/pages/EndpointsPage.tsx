import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { Endpoint, EndpointStatus } from "../api/types";
import { Badge, type BadgeProps } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Drawer } from "../components/ui/Drawer";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { FormField } from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { SecretReveal } from "../components/ui/SecretReveal";
import { SkeletonRow } from "../components/ui/Skeleton";
import { useEndpointMutations, useEndpoints } from "../hooks/useEndpoints";
import { fmtMs, timeAgo } from "../lib/format";
import { receivesEvent, TEST_EVENT_TYPE } from "../lib/subscriptions";

interface EndpointForm {
  url: string;
  eventTypes: string;
  timeoutMs: number;
  rateLimit: string;
}

const EMPTY_FORM: EndpointForm = { url: "", eventTypes: "*", timeoutMs: 10_000, rateLimit: "" };

const STATUS_TONE: Record<EndpointStatus, NonNullable<BadgeProps["tone"]>> = {
  active: "ok",
  user_paused: "warn",
  paused: "warn",
  half_open: "accent",
  disabled: "danger",
};

const STATUS_LABEL: Record<EndpointStatus, string> = {
  active: "Active",
  user_paused: "Paused",
  paused: "Auto-paused",
  half_open: "Recovering",
  disabled: "Disabled",
};

function messageOf(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Something went wrong. Try again.";
}

function parseTypes(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export default function EndpointsPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const { data, isLoading, error } = useEndpoints(projectId);
  const { create, update, pause, resume, rotate, remove } = useEndpointMutations(projectId);

  const [drawer, setDrawer] = useState<
    { mode: "create" } | { mode: "edit"; endpoint: Endpoint } | null
  >(null);
  const [form, setForm] = useState<EndpointForm>(EMPTY_FORM);
  const [secret, setSecret] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Endpoint | null>(null);

  const endpoints: Endpoint[] = data?.data ?? [];

  const openCreate = (): void => {
    setForm(EMPTY_FORM);
    create.reset();
    setDrawer({ mode: "create" });
  };

  const openEdit = (ep: Endpoint): void => {
    setForm({
      url: ep.url,
      eventTypes: ep.eventTypes.join(", "),
      timeoutMs: ep.timeoutMs,
      rateLimit: ep.rateLimitPerMin ? String(ep.rateLimitPerMin) : "",
    });
    update.reset();
    setDrawer({ mode: "edit", endpoint: ep });
  };

  const payload = () => ({
    url: form.url.trim(),
    eventTypes: parseTypes(form.eventTypes),
    timeoutMs: form.timeoutMs,
    rateLimitPerMin: form.rateLimit ? Number(form.rateLimit) : null,
  });

  const onSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!drawer) return;
    if (drawer.mode === "create") {
      const created = await create.mutateAsync(payload());
      setDrawer(null);
      setSecret(created.signingSecret);
    } else {
      await update.mutateAsync({ id: drawer.endpoint.id, input: payload() });
      setDrawer(null);
    }
  };

  const onRotate = async (ep: Endpoint): Promise<void> => {
    const result = await rotate.mutateAsync(ep.id);
    setSecret(result.signingSecret);
  };

  const formError = messageOf(drawer?.mode === "create" ? create.error : update.error);

  return (
    <>
      <PageHeader
        title="Endpoints"
        description="URLs in your app that receive signed webhook deliveries."
        actions={<Button onClick={openCreate}>+ Add endpoint</Button>}
      />

      <ErrorBanner
        message={messageOf(error) ?? messageOf(pause.error ?? resume.error ?? remove.error)}
      />

      {isLoading ? (
        <div className="space-y-3">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : endpoints.length === 0 ? (
        <EmptyState
          icon="🔗"
          title="No endpoints yet"
          body="An endpoint is a URL in your app that accepts POST requests. Add one, then send a test event."
          action={<Button onClick={openCreate}>Add your first endpoint</Button>}
        />
      ) : (
        <ul className="space-y-3">
          {endpoints.map((ep) => {
            const receivesTest = receivesEvent(ep.eventTypes, TEST_EVENT_TYPE);
            return (
              <li
                key={ep.id}
                className="glass flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATUS_TONE[ep.status]}>{STATUS_LABEL[ep.status]}</Badge>
                    {!receivesTest ? (
                      <Badge tone="warn" dot={false}>
                        No test.ping subscription
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mono truncate text-sm text-fg">{ep.url}</p>
                  <p className="text-xs text-muted">
                    {ep.eventTypes.join(", ")} · timeout {fmtMs(ep.timeoutMs)} · updated{" "}
                    {timeAgo(ep.updatedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ep.status === "user_paused" ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={resume.isPending}
                      onClick={() => {
                        resume.mutate(ep.id);
                      }}
                    >
                      Resume
                    </Button>
                  ) : ep.status === "active" ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={pause.isPending}
                      onClick={() => {
                        pause.mutate(ep.id);
                      }}
                    >
                      Pause
                    </Button>
                  ) : null}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      openEdit(ep);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={rotate.isPending}
                    onClick={() => {
                      void onRotate(ep);
                    }}
                  >
                    Rotate secret
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setConfirmDelete(ep);
                    }}
                    className="text-danger hover:text-danger"
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Drawer
        open={drawer !== null}
        title={drawer?.mode === "edit" ? "Edit endpoint" : "New endpoint"}
        onClose={() => {
          setDrawer(null);
        }}
      >
        <form
          onSubmit={(e) => {
            void onSubmit(e).catch(() => undefined);
          }}
          className="space-y-5"
        >
          <ErrorBanner message={formError} />
          <FormField label="URL" hint="Must be https in production.">
            <Input
              type="url"
              required
              autoFocus
              value={form.url}
              placeholder="https://your-app.com/webhooks"
              onChange={(e) => {
                setForm((f) => ({ ...f, url: e.target.value }));
              }}
            />
          </FormField>
          <FormField
            label="Event types"
            hint="Comma separated. Use * for everything, or order.* for a family."
          >
            <Input
              required
              value={form.eventTypes}
              onChange={(e) => {
                setForm((f) => ({ ...f, eventTypes: e.target.value }));
              }}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Timeout (ms)">
              <Input
                type="number"
                min={1000}
                max={30000}
                value={form.timeoutMs}
                onChange={(e) => {
                  setForm((f) => ({ ...f, timeoutMs: Number(e.target.value) }));
                }}
              />
            </FormField>
            <FormField label="Rate limit / min">
              <Input
                type="number"
                min={1}
                max={100000}
                placeholder="None"
                value={form.rateLimit}
                onChange={(e) => {
                  setForm((f) => ({ ...f, rateLimit: e.target.value }));
                }}
              />
            </FormField>
          </div>
          <Button type="submit" className="w-full" loading={create.isPending || update.isPending}>
            {drawer?.mode === "edit" ? "Save changes" : "Create endpoint"}
          </Button>
        </form>
      </Drawer>

      <Modal
        open={secret !== null}
        title="Signing secret"
        onClose={() => {
          setSecret(null);
        }}
      >
        {secret ? (
          <SecretReveal
            label="Signing secret"
            value={secret}
            onDone={() => {
              setSecret(null);
            }}
          />
        ) : null}
      </Modal>

      <Modal
        open={confirmDelete !== null}
        title="Delete endpoint?"
        onClose={() => {
          setConfirmDelete(null);
        }}
      >
        <div className="space-y-5">
          <p className="text-sm text-fg-secondary">
            This permanently removes <span className="mono text-fg">{confirmDelete?.url}</span>{" "}
            along with its delivery history. Queued deliveries are cancelled.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmDelete(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => {
                if (!confirmDelete) return;
                remove.mutate(confirmDelete.id, {
                  onSettled: () => {
                    setConfirmDelete(null);
                  },
                });
              }}
            >
              Delete endpoint
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
