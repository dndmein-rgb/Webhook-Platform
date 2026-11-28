import { useEndpointHealth } from "../hooks/useEndpoints";
import { timeAgo } from "../lib/format";

export default function EndpointHealth({
  projectId,
  endpointId,
  status,
}: {
  projectId: string;
  endpointId: string;
  status: string;
}) {
  const h = useEndpointHealth(projectId, endpointId);
  if (h.isLoading) return <span className="text-xs text-muted">Loading health…</span>;
  if (!h.data) return null;
  const d = h.data;

  return (
    <div className="space-y-1 text-xs">
      <div className="text-muted">
        Last success <span className="text-slate-200">{timeAgo(d.lastSuccess?.at)}</span>
      </div>
      <div className="text-muted">
        Failures in a row{" "}
        <span className={d.consecutiveFailures > 0 ? "text-amber-300" : "text-slate-200"}>
          {String(d.consecutiveFailures)}
        </span>
      </div>
      {d.lastError && (
        <div className="truncate text-danger" title={d.lastError.responseBody ?? undefined}>
          Last error: {d.lastError.errorType ?? `HTTP ${String(d.lastError.statusCode)}`} ·{" "}
          {timeAgo(d.lastError.at)}
        </div>
      )}
      {status !== "active" && <div className="text-amber-200">{d.reason}</div>}
    </div>
  );
}