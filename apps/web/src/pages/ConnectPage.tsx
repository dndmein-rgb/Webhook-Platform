import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getProject } from "../api/projects";
import { useEndpoints } from "../hooks/useEndpoints";
import { useSendTestEvent } from "../hooks/useConnect";
import ErrorBox from "../components/ErrorBox";
import { ApiError } from "../api/client";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "";

function CodeBlock({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-bg">
      <div className="flex items-center justify-between border-b border-border px-4 py-2 text-xs text-muted">
        <span>{label}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
              }, 1500);
            });
          }}
          className="rounded px-2 py-1 hover:bg-border/60 hover:text-white"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
        {code}
      </pre>
    </div>
  );
}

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
  const endpoints = useEndpoints(projectId);
  const test = useSendTestEvent(projectId);

  const hasEndpoint = (endpoints.data?.data.length ?? 0) > 0;
  const endpointsPath = `/projects/${projectId}/endpoints`;
  const keysPath = `/projects/${projectId}/api-keys`;

  const snippet = `// 1. Send an event from your app (Node 18+ / any runtime with fetch)
const PROJECT_ID = "${projectId}";
const API_KEY = process.env.WEBHOOK_API_KEY; // whk_live_...

await fetch("${API_BASE || window.location.origin}/v1/projects/" + PROJECT_ID + "/events", {
  method: "POST",
  headers: {
    authorization: "Bearer " + API_KEY,
    "content-type": "application/json",
    // One key per real business event. Retries with the same key are safe.
    "idempotency-key": "order-" + orderId,
  },
  body: JSON.stringify({
    type: "order.created",
    payload: { orderId, total },
  }),
});`;

  const verifySnippet = `import { createHmac, timingSafeEqual } from "node:crypto";

// Put the signing secret (whsec_...) in your environment, never in source.
const SECRET = process.env.WEBHOOK_SECRET!;

export function verifyWebhook(rawBody: string, headers: Record<string, string | undefined>) {
  const id = headers["webhook-id"];
  const ts = headers["webhook-timestamp"];
  const sig = headers["webhook-signature"];
  if (!id || !ts || !sig) return false;

  // Reject anything older than 5 minutes (replay protection).
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;

  const key = Buffer.from(SECRET.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key)
    .update(\`\${id}.\${ts}.\${rawBody}\`, "utf8")
    .digest();

  return sig.split(" ").some((part) => {
    if (!part.startsWith("v1,")) return false;
    const got = Buffer.from(part.slice(3), "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}`;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-wide text-muted">Project</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {project.data?.name ?? "Connect your app"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Four steps to send your first event and see it delivered.
        </p>
      </header>

      <ErrorBox
        message={
          test.error instanceof ApiError
            ? test.error.message
            : test.error
              ? "Test event failed"
              : null
        }
      />

      <Step n={1} title="Copy your project ID">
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

      <Step n={2} title="Create an API key for your app">
        <p className="mb-3 text-sm text-muted">
          Your backend uses this key to send events. It is shown once, so store it in your app's
          environment as <code className="font-mono">WEBHOOK_API_KEY</code>.
        </p>
        <Link
          to={keysPath}
          className="inline-flex rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          Manage API keys
        </Link>
      </Step>

      <Step n={3} title="Add a receiver endpoint" done={hasEndpoint}>
        <p className="mb-3 text-sm text-muted">
          {hasEndpoint
            ? "At least one endpoint is registered."
            : "Point the platform at a URL in your app that accepts signed POSTs."}
        </p>
        <Link
          to={endpointsPath}
          className="inline-flex rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
        >
          {hasEndpoint ? "View endpoints" : "Add endpoint"}
        </Link>
      </Step>

      <Step n={4} title="Send a test event">
        <p className="mb-3 text-sm text-muted">
          Sends a <code className="font-mono">test.ping</code> through the real pipeline to every
          matching endpoint. Watch it arrive on the Deliveries page.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!hasEndpoint || test.isPending}
            onClick={() => {
              test.mutate();
            }}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {test.isPending ? "Sending…" : "Send test event"}
          </button>
          {!hasEndpoint && (
            <span className="text-xs text-muted">Add an endpoint first.</span>
          )}
          {test.isSuccess && (
            <Link to={`/projects/${projectId}/deliveries`} className="text-sm text-accent">
              View deliveries →
            </Link>
          )}
        </div>
      </Step>

      <section className="space-y-4 rounded-xl border border-border bg-panel p-6">
        <h2 className="text-base font-semibold">Integration code</h2>
        <CodeBlock label="Send events from your backend" code={snippet} />
        <CodeBlock label="Verify signatures in your receiver" code={verifySnippet} />
      </section>
    </div>
  );
}