import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import ErrorBox from "../components/ErrorBox";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useOverview } from "../hooks/useOverview";
import { useProject } from "../hooks/useProjects";

export default function ProjectOverview() {
  const { projectId = "" } = useParams();
  const project = useProject(projectId);
  const overview = useOverview(projectId);

  const endpoints = overview.data?.endpoints ?? [];
  const activeEndpoints = endpoints.filter((e) => e.status === "active").length;
  const unhealthy = endpoints.filter((e) => e.status !== "active").length;
  const dead = overview.data?.deadDeliveries ?? [];
  const pending = overview.data?.pendingDeliveries ?? [];

  const error = overview.error ?? project.error;
  const errorMessage =
    error instanceof ApiError ? error.message : error ? "Failed to load overview" : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{project.data?.name ?? "Overview"}</h1>
        <p className="mt-1 font-mono text-xs text-muted">{projectId}</p>
      </div>

      <ErrorBox message={errorMessage} />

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
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-muted">
            Nothing has been dead-lettered. Every recent delivery reached its endpoint.
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-panel">
            {dead.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/projects/${projectId}/deliveries?eventId=${d.eventId}`}
                  className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-border/30"
                >
                  <div className="min-w-0">
                    <div className="text-sm">{d.deadReason ?? "dead"}</div>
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
        <p className="text-xs text-muted">Counts reflect up to 100 recent rows per status.</p>
      </section>
    </div>
  );
}