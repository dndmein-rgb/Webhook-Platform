import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import ErrorBox from "../components/ErrorBox";

import { useEvent } from "../hooks/useEvents";
import JsonView from "../components/JsonView.js";

export default function EventDetailPage() {
  const { projectId = "", eventId = "" } = useParams();
  const { data, isLoading, error } = useEvent(projectId, eventId);

  return (
    <div className="space-y-6">
      <Link to={`/projects/${projectId}/events`} className="text-sm text-muted hover:text-white">
        ← Back to events
      </Link>

      {isLoading && <p className="text-muted">Loading event…</p>}
      <ErrorBox message={error instanceof ApiError ? error.message : error ? "Failed to load event" : null} />

      {data && (
        <>
          <div>
            <h1 className="font-mono text-xl font-semibold">{data.type}</h1>
            <div className="mt-1 font-mono text-xs text-muted">{data.id}</div>
          </div>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted">Received</dt>
            <dd>{new Date(data.createdAt).toLocaleString()}</dd>
          </dl>
          <div>
            <h2 className="mb-2 text-sm font-medium text-muted">Payload</h2>
            <JsonView value={data.payload} />
          </div>
          <p className="text-sm text-muted">
            Deliveries for this event are listed on the Deliveries page, filtered by event.
          </p>
        </>
      )}
    </div>
  );
}