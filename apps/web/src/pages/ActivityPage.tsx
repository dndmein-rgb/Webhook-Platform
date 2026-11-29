import { useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";
import { Icons } from "../components/Icons";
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
    <div className="space-y-5">
      <header>
        <h1 className="ui-page-title">Activity</h1>
        <p className="ui-page-desc">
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
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ui-skeleton h-14" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No activity yet"
          body="Changes to keys, endpoints, and deliveries appear here. Automatic pauses from failing receivers appear here too."
          icon={<Icons.activity size={20} />}
        />
      ) : (
        <>
          <ol className="relative space-y-2 border-l border-border pl-6">
            {rows.map((r) => {
              const isBreaker = r.action.startsWith("endpoint.breaker.");
              const isWarning = isBreaker && !r.action.endsWith("recovered");
              const isDelete = r.action.includes("delete") || r.action.includes("revoke");
              return (
                <li key={r.id} className="ui-card relative px-4 py-3">
                  <span
                    aria-hidden
                    className={[
                      "absolute -left-[31px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-bg",
                      isWarning ? "bg-warn" : isDelete ? "bg-danger" : "bg-accent",
                    ].join(" ")}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-fg">{eventLabel(r.action)}</div>
                    <div
                      className="text-xs text-muted"
                      title={new Date(r.createdAt).toLocaleString()}
                    >
                      {timeAgo(r.createdAt)}
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span>{ACTOR_LABEL[r.actorType] ?? r.actorType}</span>
                    {r.resource ? (
                      <span className="ui-mono">
                        {r.resource}
                        {r.resourceId ? ` · ${r.resourceId.slice(0, 10)}…` : ""}
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
          {audit.hasNextPage ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  void audit.fetchNextPage();
                }}
                disabled={audit.isFetchingNextPage}
                className="ui-btn-secondary"
              >
                {audit.isFetchingNextPage ? "Loading…" : "Load more"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}