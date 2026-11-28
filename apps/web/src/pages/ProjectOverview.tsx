import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useChecklist } from "../hooks/useChecklist";
import { useOverview } from "../hooks/useOverview";
import { useProject } from "../hooks/useProjects";

export default function ProjectOverview() {
  const { projectId = "" } = useParams();
  const project = useProject(projectId);
  const overview = useOverview(projectId);
  const { steps, loading } = useChecklist(projectId);

  const endpoints = overview.data?.endpoints ?? [];
  const activeEndpoints = endpoints.filter((e) => e.status === "active").length;
  const unhealthy = endpoints.filter((e) => e.status !== "active").length;
  const dead = overview.data?.deadDeliveries ?? [];
  const pending = overview.data?.pendingDeliveries ?? [];

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;

  const error = overview.error ?? project.error;
  const errorMessage =
    error instanceof ApiError ? error.message : error ? "Failed to load overview" : null;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-wide text-muted">Overview</p>
        <h1 className="text-2xl font-semibold tracking-tight">{project.data?.name ?? "Project"}</h1>
        <p className="mt-1 font-mono text-xs text-muted">{projectId}</p>
      </header>

      <ErrorBox message={errorMessage} />

      <section className="rounded-xl border border-border bg-panel p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">
              {allDone ? "You're connected" : "Get to your first delivery"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {allDone
                ? "Every step is complete. Events are flowing end to end."
                : `${String(doneCount)} of ${String(steps.length)} steps complete.`}
            </p>
          </div>
          <Link
            to={`/projects/${projectId}/connect`}
            className="rounded-md border border-border px-3 py-2 text-sm hover:bg-border/40"
          >
            Open connect guide
          </Link>
        </div>

        <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-ok transition-all"
            style={{ width: `${String((doneCount / steps.length) * 100)}%` }}
          />
        </div>

        {loading ? (
          <div className="space-y-2">
            {steps.map((s) => (
              <div key={s.id} className="h-12 animate-pulse rounded-lg bg-bg" />
            ))}
          </div>
        ) : (
          <ol className="space-y-2">
            {steps.map((s, i) => (
              <li
                key={s.id}
                className="flex items-center gap-4 rounded-lg border border-border bg-bg px-4 py-3"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    s.done ? "bg-ok/20 text-ok" : "bg-accent/15 text-accent"
                  }`}
                >
                  {s.done ? "✓" : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-medium ${s.done ? "text-muted line-through" : ""}`}>
                    {s.title}
                  </div>
                  <div className="text-xs text-muted">{s.description}</div>
                </div>
                {!s.done && (
                  <Link
                    to={s.href}
                    className="shrink-0 rounded-md px-3 py-1.5 text-sm text-accent hover:bg-accent/10"
                  >
                    Go →
                  </Link>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Endpoints" value={endpoints.length} />
        <StatCard label="Active" value={activeEndpoints} tone="ok" />
        <StatCard
          label="Paused or disabled"
          value={unhealthy}
          tone={unhealthy > 0 ? "warn" : "neutral"}
        />
        <StatCard
          label="Pending deliveries"
          value={pending.length}
          tone={pending.length > 0 ? "warn" : "neutral"}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent dead deliveries</h2>
          <Link to={`/projects/${projectId}/deliveries`} className="text-sm text-accent">
            View all
          </Link>
        </div>
        {overview.isLoading ? (
          <p className="text-muted">Loading…</p>
        ) : dead.length === 0 ? (
          <EmptyState
            title="Nothing dead-lettered"
            body="Every recent delivery reached its endpoint. Failed deliveries appear here after retries run out."
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-panel">
            {dead.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/projects/${projectId}/deliveries`}
                  className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-border/30"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm">{d.deadReason ?? "dead"}</div>
                    <div className="mt-0.5 font-mono text-xs text-muted">{d.id}</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted">
                    <span>{d.attemptCount} attempts</span>
                    <StatusBadge status={d.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}