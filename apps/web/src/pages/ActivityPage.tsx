import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import type { AuditEntry } from "../api/types";
import { Badge, type BadgeProps } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useAudit } from "../hooks/useAudit";
import { eventLabel, timeAgo } from "../lib/format";

type ActorType = AuditEntry["actorType"];

const ACTOR_LABEL: Record<ActorType, string> = {
  user: "You",
  api_key: "API key",
  system: "Platform",
};

function toneFor(action: string): NonNullable<BadgeProps["tone"]> {
  if (action.startsWith("endpoint.breaker.") && !action.endsWith("recovered")) return "warn";
  if (action.includes("delete") || action.includes("revoke")) return "danger";
  if (action.endsWith("recovered") || action.includes("create")) return "ok";
  return "accent";
}

function messageOf(err: unknown): string | null {
  if (!err) return null;
  return err instanceof ApiError ? err.message : "Failed to load activity. Try again.";
}

export default function ActivityPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const audit = useAudit(projectId);
  const rows: AuditEntry[] = audit.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <PageHeader
        title="Activity"
        description="Changes to keys, endpoints, and deliveries, plus automatic pauses from failing receivers. Newest first."
      />

      <ErrorBanner message={messageOf(audit.error)} />

      {audit.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="🕒"
          title="No activity yet"
          body="Changes to keys, endpoints, and deliveries appear here as they happen."
        />
      ) : (
        <>
          <ol className="glass relative divide-y divide-border overflow-hidden">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={toneFor(r.action)}>{eventLabel(r.action)}</Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {ACTOR_LABEL[r.actorType]}
                    {r.resource ? (
                      <>
                        {" · "}
                        <span className="mono">
                          {r.resource}
                          {r.resourceId ? ` ${r.resourceId.slice(0, 10)}…` : ""}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>
                <time
                  dateTime={r.createdAt}
                  title={new Date(r.createdAt).toLocaleString()}
                  className="shrink-0 text-xs text-muted"
                >
                  {timeAgo(r.createdAt)}
                </time>
              </li>
            ))}
          </ol>

          {audit.hasNextPage ? (
            <div className="mt-5 flex justify-center">
              <Button
                variant="secondary"
                loading={audit.isFetchingNextPage}
                onClick={() => { void audit.fetchNextPage(); }}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}