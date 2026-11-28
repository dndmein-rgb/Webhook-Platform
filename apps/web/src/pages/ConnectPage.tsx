import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { getProject } from "../api/projects";
import CodeTabs from "../components/CodeTabs";
import ErrorBox from "../components/ErrorBox";
import { TestDeliveryPanel } from "../components/DeliveryPanel";
import { useApiKeys } from "../hooks/useApiKeys";
import { useChecklist } from "../hooks/useChecklist";
import { useEndpoints } from "../hooks/useEndpoints";
import { useSendTestEvent } from "../hooks/useConnect";
import { API_ORIGIN, sendSnippet, verifySnippet } from "../lib/snippets";
import { receivesEvent, TEST_EVENT_TYPE } from "../lib/subscriptions";

function Step({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-panel p-6">
      <div className="mb-4 flex items-center gap-3">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
            done ? "bg-ok/20 text-ok" : "bg-accent/15 text-accent"
          }`}
        >
          {done ? "✓" : n}
        </span>
        <h2 className="text-base font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function ConnectPage() {
  const { projectId = "" } = useParams();

  const project = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => getProject(projectId),
    enabled: projectId.length > 0,
  });
  const keys = useApiKeys(projectId);
  const endpoints = useEndpoints(projectId);
  const test = useSendTestEvent(projectId);
  const { steps } = useChecklist(projectId);

  const base = `/projects/${projectId}`;
  const activeEndpoints = (endpoints.data?.data ?? []).filter((e) => e.status === "active");
  const hasKey = (keys.data ?? []).some((k) => k.revokedAt === null);
  const hasEndpoint = activeEndpoints.length > 0;
  const receivers = activeEndpoints.filter((e) => receivesEvent(e.eventTypes, TEST_EVENT_TYPE));
  const testDone = steps.find((s) => s.id === "test")?.done ?? false;

  const testError =
    test.error instanceof ApiError
      ? test.error.code === "no_endpoints"
        ? "No active endpoint receives test.ping yet. Add an endpoint with event type * or test.*."
        : test.error.message
      : test.error
        ? "Test event failed."
        : null;

  const sendTabs = [
    { label: "Node / TypeScript", code: sendSnippet("typescript", projectId) },
    { label: "Python", code: sendSnippet("python", projectId) },
  ];
  const verifyTabs = [
    { label: "Node / TypeScript", code: verifySnippet("typescript") },
    { label: "Python", code: verifySnippet("python") },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-wide text-muted">Connect</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {project.data?.name ?? "Connect your app"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Four steps to send your first event and see it delivered.
        </p>
      </header>

      <ErrorBox message={testError} />

      <Step n={1} title="Copy your project ID" done>
        <div className="flex items-center gap-3">
          <code className="flex-1 truncate rounded-md border border-border bg-bg px-3 py-2 font-mono text-sm">
            {projectId}
          </code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(projectId);
            }}
            className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
          >
            Copy
          </button>
        </div>
      </Step>

      <Step n={2} title="Create an API key for your app" done={hasKey}>
        <p className="mb-3 text-sm text-muted">
          Store it in your app as <code className="font-mono">WEBHOOK_API_KEY</code>. It is shown
          once.
        </p>
        <Link
          to={`${base}/api-keys`}
          className="inline-flex rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          {hasKey ? "Manage API keys" : "Create API key"}
        </Link>
      </Step>

      <Step n={3} title="Add a receiver endpoint" done={hasEndpoint}>
        <p className="mb-3 text-sm text-muted">
          {hasEndpoint
            ? `${String(activeEndpoints.length)} active endpoint${activeEndpoints.length === 1 ? "" : "s"} registered.`
            : "Point the platform at a URL in your app that accepts signed POST requests."}
        </p>
        <Link
          to={`${base}/endpoints`}
          className="inline-flex rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
        >
          {hasEndpoint ? "Manage endpoints" : "Add endpoint"}
        </Link>
      </Step>

      <Step n={4} title="Send a test event and confirm delivery" done={testDone}>
        <p className="mb-3 text-sm text-muted">
          Sends a <code className="font-mono">test.ping</code> through the real pipeline. Success
          here means your endpoint answered, not just that the event was accepted.
        </p>

        {hasEndpoint && receivers.length === 0 && (
          <div className="mb-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            Your endpoints don't subscribe to <code className="font-mono">test.ping</code>. Edit an
            endpoint and set its event types to <code className="font-mono">*</code>, or add{" "}
            <code className="font-mono">test.*</code>.
          </div>
        )}

        <button
          type="button"
          disabled={receivers.length === 0 || test.isPending}
          onClick={() => {
            test.mutate();
          }}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {test.isPending ? "Sending…" : test.data ? "Send another test" : "Send test event"}
        </button>

        {test.data && (
          <div className="mt-5">
            <TestDeliveryPanel projectId={projectId} eventId={test.data.id} />
            <Link to={`${base}/deliveries`} className="mt-3 inline-block text-sm text-accent">
              View all deliveries →
            </Link>
          </div>
        )}
      </Step>

      <section className="space-y-4 rounded-xl border border-border bg-panel p-6">
        <div>
          <h2 className="text-base font-semibold">Send events from your backend</h2>
          <p className="mt-1 text-xs text-muted">
            Base URL: <code className="font-mono">{API_ORIGIN}</code>. Replace{" "}
            <code className="font-mono">orderId</code> and <code className="font-mono">total</code>{" "}
            with your own values.
          </p>
        </div>
        <CodeTabs tabs={sendTabs} />
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-panel p-6">
        <div>
          <h2 className="text-base font-semibold">Verify signatures in your receiver</h2>
          <p className="mt-1 text-xs text-muted">
            Set <code className="font-mono">WEBHOOK_SECRET</code> to the endpoint's signing secret.
            Pass the raw request body, not re-serialized JSON.
          </p>
        </div>
        <CodeTabs tabs={verifyTabs} />
      </section>
    </div>
  );
}