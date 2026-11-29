import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { Stat } from "../components/ui/Stat";
import { useChecklist, type ChecklistStep } from "../hooks/useChecklist";
import { useOverview } from "../hooks/useOverview";
import { useProject } from "../hooks/useProjects";
import type { Delivery } from "../api/types";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ConfirmDelete } from "../components/ui/ConfirmDelete";
import { useProjectMutations } from "../hooks/useProjects";
import { Button } from "../components/ui/Button";

function errorText(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Failed to load the overview.";
}
function messageOf(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Could not delete the project.";
}

function StepRow({ step, index }: { step: ChecklistStep; index: number }) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-border bg-black/20 px-4 py-3.5">
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold ${
          step.done ? "bg-ok/20 text-ok" : "bg-accent/20 text-accent"
        }`}
      >
        {step.done ? "✓" : index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${step.done ? "text-muted line-through" : "text-fg"}`}>
          {step.title}
        </p>
        <p className="text-xs text-muted">{step.description}</p>
      </div>
      {!step.done ? (
        <Link
          to={step.href}
          className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent/10"
        >
          Start →
        </Link>
      ) : null}
    </li>
  );
}

function DeadRow({ d, projectId }: { d: Delivery; projectId: string }) {
  return (
    <li>
      <Link
        to={`/projects/${projectId}/deliveries`}
        className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-white/5"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{d.deadReason ?? "Failed"}</p>
          <p className="mono mt-0.5 truncate text-[11px] text-muted">{d.id}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs text-muted">
          <span>{d.attemptCount} attempts</span>
          <Badge tone="danger">dead</Badge>
        </div>
      </Link>
    </li>
  );
}

export default function ProjectOverview() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const project = useProject(projectId);
  const overview = useOverview(projectId);
  const { steps, loading } = useChecklist(projectId);

  const endpoints = overview.data?.endpoints ?? [];
  const active = endpoints.filter((e) => e.status === "active").length;
  const unhealthy = endpoints.length - active;
  const pending = overview.data?.pendingDeliveries ?? [];
  const dead = overview.data?.deadDeliveries ?? [];

  const done = steps.filter((s) => s.done).length;
  const allDone = done === steps.length;
  const pct = steps.length === 0 ? 0 : Math.round((done / steps.length) * 100);

  const error = errorText(overview.error ?? project.error);
  const navigate = useNavigate();
  const { remove } = useProjectMutations();
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

  const onDeleteProject = async (): Promise<void> => {
    await remove.mutateAsync(projectId);
    navigate("/projects", { replace: true });
  };

  return (
    <>
      <PageHeader
        title={project.data?.name ?? "Project"}
        description="Live health of this project's endpoints and deliveries."
        actions={
          <Link
            to={`/projects/${projectId}/endpoints`}
            className="inline-flex h-9 items-center rounded-xl border border-border bg-surface-strong px-4 text-sm font-medium hover:border-border-strong"
          >
            Manage endpoints
          </Link>
        }
      />

      <ErrorBanner message={error} />

      <Card
        className="mb-6"
        header={
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">
                {allDone ? "You're live" : "Get to your first delivery"}
              </h2>
              <p className="text-xs text-muted">
                {allDone
                  ? "Events are flowing end to end."
                  : `${String(done)} of ${String(steps.length)} steps complete`}
              </p>
            </div>
            <Badge tone={allDone ? "ok" : "accent"}>{`${String(pct)}%`}</Badge>
          </div>
        }
      >
        <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent to-violet transition-all duration-500"
            style={{ width: `${String(pct)}%` }}
          />
        </div>
        {loading ? (
          <div className="space-y-2">
            {steps.map((s) => (
              <Skeleton key={s.id} className="h-14" />
            ))}
          </div>
        ) : (
          <ol className="space-y-2.5">
            {steps.map((s, i) => (
              <StepRow key={s.id} step={s} index={i} />
            ))}
          </ol>
        )}
      </Card>

      <div className="mb-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Endpoints" value={overview.isLoading ? "—" : endpoints.length} />
        <Stat label="Active" value={overview.isLoading ? "—" : active} tone="ok" />
        <Stat
          label="Paused / disabled"
          value={overview.isLoading ? "—" : unhealthy}
          tone={unhealthy > 0 ? "warn" : "neutral"}
        />
        <Stat
          label="In queue"
          value={overview.isLoading ? "—" : pending.length}
          tone={pending.length > 0 ? "accent" : "neutral"}
        />
      </div>

      <Card
        padded={false}
        header={
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent failures</h2>
            <Link
              to={`/projects/${projectId}/deliveries`}
              className="text-xs text-accent hover:underline"
            >
              View all
            </Link>
          </div>
        }
      >
        {overview.isLoading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-12" />
          </div>
        ) : dead.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No failed deliveries"
              body="Everything recent reached its endpoint. Failures appear here after retries are exhausted."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {dead.map((d) => (
              <DeadRow key={d.id} d={d} projectId={projectId} />
            ))}
          </ul>
        )}
      </Card>

      <Card
        className="mt-10 border-danger/30"
        header={<h2 className="text-sm font-semibold text-danger">Danger zone</h2>}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium">Delete this project</p>
            <p className="text-xs text-muted">
              Removes all endpoints, keys, events, and deliveries. Activity history is kept.
            </p>
          </div>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmOpen(true);
            }}
          >
            Delete project
          </Button>
        </div>
      </Card>

      <p className="mt-6 text-xs text-muted">Refreshed automatically every 15 seconds.</p>

      <ConfirmDelete
        open={confirmOpen}
        title="Delete project?"
        description="This permanently deletes the project and everything in it. This cannot be undone."
        {...(project.data?.name ? { confirmText: project.data.name } : {})}
        busy={remove.isPending}
        error={messageOf(remove.error)}
        onConfirm={() => {
          void onDeleteProject();
        }}
        onClose={() => {
          setConfirmOpen(false);
        }}
      />
    </>
  );
}
