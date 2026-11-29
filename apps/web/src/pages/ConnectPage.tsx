import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { getProject } from "../api/projects";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useApiKeys } from "../hooks/useApiKeys";
import { useChecklist } from "../hooks/useChecklist";
import { useEndpoints } from "../hooks/useEndpoints";
import { useSendTestEvent } from "../hooks/useConnect";
import { useEventDeliveries } from "../hooks/useEventDeliveries";
import { API_ORIGIN, sendSnippet, verifySnippet } from "../lib/snippets";
import { receivesEvent, TEST_EVENT_TYPE } from "../lib/subscriptions";
import { CodeBlock } from "../components/ui/CodeBlock.js";

type Lang = "typescript" | "python";

function LangTabs({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const items: { id: Lang; label: string }[] = [
    { id: "typescript", label: "Node / TS" },
    { id: "python", label: "Python" },
  ];
  return (
    <div className="glass inline-flex gap-1 p-1">
      {items.map((i) => (
        <button
          key={i.id}
          type="button"
          onClick={() => {
            onChange(i.id);
          }}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${value === i.id ? "bg-white/10 text-fg" : "text-muted hover:text-fg"}`}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

interface StepCardProps {
  index: number;
  title: string;
  description: string;
  done: boolean;
  children?: React.ReactNode;
}

function StepCard({ index, title, description, done, children }: StepCardProps) {
  return (
    <Card>
      <div className="flex gap-4">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${
            done ? "bg-ok/20 text-ok" : "bg-gradient-to-br from-accent/30 to-violet/30 text-fg"
          }`}
        >
          {done ? "✓" : index}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold">{title}</h3>
            {done ? <Badge tone="ok">Done</Badge> : null}
          </div>
          <p className="text-sm text-fg-secondary">{description}</p>
          {children}
        </div>
      </div>
    </Card>
  );
}

export default function ConnectPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const [lang, setLang] = useState<Lang>("typescript");

  const project = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => getProject(projectId),
    enabled: projectId.length > 0,
  });
  const keys = useApiKeys(projectId);
  const endpoints = useEndpoints(projectId);
  const test = useSendTestEvent(projectId);
  const deliveries = useEventDeliveries(projectId, test.data?.id ?? null);
  const { steps } = useChecklist(projectId);

  const activeEndpoints = (endpoints.data?.data ?? []).filter((e) => e.status === "active");
  const receivers = activeEndpoints.filter((e) => receivesEvent(e.eventTypes, TEST_EVENT_TYPE));
  const hasKey = (keys.data ?? []).some((k) => k.revokedAt === null);
  const hasEndpoint = activeEndpoints.length > 0;
  const testDone = steps.find((s) => s.id === "test")?.done ?? false;

  const rows = deliveries.data?.data ?? [];
  const delivered = rows.length > 0 && rows.every((d) => d.status === "succeeded");
  const failed = rows.some((d) => d.status === "dead");

  const testError =
    test.error instanceof ApiError
      ? test.error.code === "no_endpoints"
        ? "No active endpoint receives test.ping yet. Add * or test.* to an endpoint."
        : test.error.message
      : test.error
        ? "Test event failed. Try again."
        : null;

  return (
    <>
      <PageHeader
        title={project.data?.name ?? "Connect your app"}
        description="Four steps from zero to a verified delivery."
      />

      <ErrorBanner message={testError} />

      <div className="grid gap-5">
        <StepCard
          index={1}
          title="Create an API key"
          done={hasKey}
          description="Your backend uses this key to send events. It is shown once."
        >
          <Link
            to={`/projects/${projectId}/api-keys`}
            className="inline-flex h-9 items-center rounded-xl bg-surface-strong px-4 text-sm font-medium hover:bg-white/10"
          >
            {hasKey ? "Manage API keys" : "Create API key"}
          </Link>
        </StepCard>

        <StepCard
          index={2}
          title="Add an endpoint"
          done={hasEndpoint}
          description="The URL in your app that receives signed POST requests from the platform."
        >
          <Link
            to={`/projects/${projectId}/endpoints`}
            className="inline-flex h-9 items-center rounded-xl bg-surface-strong px-4 text-sm font-medium hover:bg-white/10"
          >
            {hasEndpoint ? "Manage endpoints" : "Add endpoint"}
          </Link>
        </StepCard>

        <StepCard
          index={3}
          title="Send a test event"
          done={testDone || delivered}
          description="Sends test.ping through the real pipeline. Success means your endpoint answered, not just that the event was accepted."
        >
          {hasEndpoint && receivers.length === 0 ? (
            <div className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn">
              Your endpoints don't subscribe to test.ping. Set their event types to * or test.*.
            </div>
          ) : null}
          <Button
            loading={test.isPending}
            disabled={receivers.length === 0}
            onClick={() => {
              test.mutate();
            }}
          >
            {test.data ? "Send another test" : "Send test event"}
          </Button>
          {test.data ? (
            <div
              className={`mt-2 rounded-xl border px-4 py-3 text-sm ${
                delivered
                  ? "border-ok/30 bg-ok/10 text-ok"
                  : failed
                    ? "border-danger/30 bg-danger/10 text-danger"
                    : "border-accent/30 bg-accent/10 text-accent"
              }`}
            >
              {delivered
                ? "Delivered. Your endpoint returned 2xx."
                : failed
                  ? "Not delivered. Check the Deliveries page, fix your receiver, then replay."
                  : "Delivering to your endpoint…"}
            </div>
          ) : null}
        </StepCard>

        <StepCard
          index={4}
          title="Verify signatures"
          done={false}
          description="Confirm each request really came from the platform before you trust it."
        >
          <CodeBlock
            code={verifySnippet(lang)}
            language={lang}
            filename={lang === "python" ? "verify_webhook.py" : "verifyWebhook.ts"}
          />
        </StepCard>
      </div>

      <Card
        className="mt-5"
        header={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Send events from your backend</h2>
              <p className="text-xs text-muted">
                Base URL <span className="mono">{API_ORIGIN}</span> · project{" "}
                <span className="mono">{projectId}</span>
              </p>
            </div>
            <LangTabs value={lang} onChange={setLang} />
          </div>
        }
      >
        {project.isLoading ? (
          <Skeleton className="h-40" />
        ) : (
          <CodeBlock
            code={sendSnippet(lang, projectId)}
            language={lang}
            filename={lang === "python" ? "send_event.py" : "sendEvent.ts"}
          />
        )}
      </Card>
    </>
  );
}
