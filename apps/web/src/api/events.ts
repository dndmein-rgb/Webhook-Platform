import { api, buildQuery } from "./client";
import type { EventRecord, Page } from "./types";

export function listEvents(projectId: string, cursor?: string): Promise<Page<EventRecord>> {
  return api<Page<EventRecord>>(
    `/v1/projects/${projectId}/events${buildQuery({ cursor, limit: 25 })}`,
  );
}

export function getEvent(projectId: string, eventId: string): Promise<EventRecord> {
  return api<EventRecord>(`/v1/projects/${projectId}/events/${eventId}`);
}

/**
 * Ingest uses an API key, not the user session. The request is anonymous from the
 * session's point of view, so the key is passed explicitly.
 */
export async function sendEvent(
  projectId: string,
  apiKey: string,
  input: { type: string; payload: unknown; idempotencyKey: string },
): Promise<{ result: EventRecord; replayed: boolean }> {
  const res = await fetch(`/v1/projects/${projectId}/events`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
      "idempotency-key": input.idempotencyKey,
    },
    body: JSON.stringify({
      type: input.type,
      payload: input.payload,
    }),
  });

  const body: unknown = await res.json();

  if (!res.ok) {
    const msg =
      (body as { error?: { message?: string } }).error?.message ??
      `Request failed (${String(res.status)})`;

    throw new Error(msg);
  }

  return {
    result: body as EventRecord,
    replayed: res.headers.get("Idempotent-Replayed") === "true",
  };
}
