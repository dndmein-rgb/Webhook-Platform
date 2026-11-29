import { api, buildQuery, ApiError } from "./client";
import type { EventRecord, Page } from "./types";

export interface EventFilters {
  type?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
}
export function listEvents(
  projectId: string,
  cursor: string | undefined,
  f: EventFilters = {},
): Promise<Page<EventRecord>> {
  return api<Page<EventRecord>>(
    `/v1/projects/${projectId}/events${buildQuery({
      cursor,
      limit: 25,
      type: f.type,
      from: f.from,
      to: f.to,
    })}`,
  );
}

export function getEvent(projectId: string, eventId: string): Promise<EventRecord> {
  return api<EventRecord>(`/v1/projects/${projectId}/events/${eventId}`);
}

export function sendTestEvent(projectId: string): Promise<EventRecord> {
  return api<EventRecord>(`/v1/projects/${projectId}/events/test`, { method: "POST" });
}
export function deleteEvent(projectId: string, eventId: string): Promise<void> {
  return api<undefined>(`/v1/projects/${projectId}/events/${eventId}`, { method: "DELETE" });
}
/** Ingest authenticates with an API key, not the user session. */
export async function sendEvent(
  projectId: string,
  apiKey: string,
  input: { type: string; payload: unknown; idempotencyKey: string },
): Promise<{ result: EventRecord; replayed: boolean }> {
  let res: Response;
  try {
    res = await fetch(`/v1/projects/${projectId}/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
        "idempotency-key": input.idempotencyKey,
      },
      body: JSON.stringify({ type: input.type, payload: input.payload }),
    });
  } catch {
    throw new ApiError(0, "network_error", "Cannot reach the API to send the event.");
  }

  const body: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const msg =
      (body as { error?: { message?: string } } | undefined)?.error?.message ??
      `Request failed (${String(res.status)})`;
    throw new ApiError(res.status, "http_error", msg);
  }
  return {
    result: body as EventRecord,
    replayed: res.headers.get("Idempotent-Replayed") === "true",
  };
}
