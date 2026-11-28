export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${String(s)}s ago`;
  if (s < 3600) return `${String(Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${String(Math.floor(s / 3600))}h ago`;
  return `${String(Math.floor(s / 86400))}d ago`;
}

export function fmtMs(ms: number | null | undefined): string {
  return ms === null || ms === undefined ? "—" : `${String(ms)} ms`;
}

export function isTerminal(status: string): boolean {
  return status === "succeeded" || status === "dead";
}

/** Converts a datetime-local value (no timezone) into an ISO instant, or undefined when empty. */
export function localToIso(local: string): string | undefined {
  return local ? new Date(local).toISOString() : undefined;
}

export const EVENT_LABELS: Record<string, string> = {
  "endpoint.create": "Endpoint created",
  "endpoint.update": "Endpoint updated",
  "endpoint.delete": "Endpoint deleted",
  "endpoint.pause": "Endpoint paused by user",
  "endpoint.resume": "Endpoint resumed",
  "endpoint.secret_rotate": "Signing secret rotated",
  "endpoint.breaker.paused": "Circuit breaker opened: deliveries paused",
  "endpoint.breaker.half_open": "Circuit breaker testing the receiver",
  "endpoint.breaker.recovered": "Circuit breaker closed: receiver healthy",
  "endpoint.breaker.disabled": "Endpoint disabled after failed recovery",
  "api_key.create": "API key created",
  "api_key.revoke": "API key revoked",
  "event.ingest": "Event received from API",
  "event.test": "Test event sent",
  "delivery.replay": "Deliveries replayed",
  "project.create": "Project created",
  "project.rename": "Project renamed",
  "project.delete": "Project deleted",
};

export function eventLabel(action: string): string {
  return EVENT_LABELS[action] ?? action.replace(/[._]/g, " ");
}
