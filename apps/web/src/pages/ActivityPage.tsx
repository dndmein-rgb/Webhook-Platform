import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import { useAudit } from "../hooks/useAudit";
import { eventLabel, timeAgo } from "../lib/format";

const ACTOR_LABEL: Record<string, string> = {
  user: "You",
  api_key: "API key",
  system: "Platform",
};

export default function ActivityPage() {
  const { projectId = "" } = useParams();
  const audit = useAudit(projectId);
  const rows = audit.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <p className="mt-1 text-sm text-muted">
          What changed in this project and why deliveries may have stopped. Newest first.
        </p>
      </header>

      <ErrorBox
        message={
          audit.error instanceof ApiError
            ? audit.error.message
            : audit.error
              ? "Failed to load activity"
              : null
        }
      />

      {audit.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-panel" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No activity yet"
          body="Changes to keys, endpoints, and deliveries appear here. Automatic pauses from failing receivers appear here too."
        />
      ) : (
        <>
          <ol className="relative space-y-2 border-l border-border pl-6">
            {rows.map((r) => {
              const isBreaker = r.action.startsWith("endpoint.breaker.");
              const isWarning = isBreaker && !r.action.endsWith("recovered");
              return (
                <li key={r.id} className="relative rounded-lg border border-border bg-panel px-4 py-3">
                  <span
                    aria-hidden
                    className={`absolute -left-[31px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-bg ${
                      isWarning ? "bg-amber-400" : r.action.includes("delete") ? "bg-danger" : "bg-accent"
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium">{eventLabel(r.action)}</div>
                    <div className="text-xs text-muted" title={new Date(r.createdAt).toLocaleString()}>
                      {timeAgo(r.createdAt)}
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
                    <span>by {ACTOR_LABEL[r.actorType] ?? r.actorType}</span>
                    {r.resourceId && <span className="font-mono">{r.resource} {r.resourceId.slice(0, 10)}…</span>}
                    {r.meta != null && (
                      <span className="font-mono">
                        {JSON.stringify(r.meta).slice(0, 120)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {audit.hasNextPage && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => { void audit.fetchNextPage(); }}
                disabled={audit.isFetchingNextPage}
                className="rounded-md border border-border px-4 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
              >
                {audit.isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}