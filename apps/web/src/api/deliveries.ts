import { api, buildQuery } from "./client";
import type { Delivery, DeliveryAttempt, DeliveryStatus, Page, ReplayDeadResult } from "./types";

export interface DeliveryFilters {
  status?: DeliveryStatus;
  endpointId?: string;
  eventId?: string;
  from?: string;
  to?: string;
  cursor?: string;
}

const base = (projectId: string) => `/v1/projects/${projectId}`;

export function listDeliveries(projectId: string, f: DeliveryFilters): Promise<Page<Delivery>> {
  return api<Page<Delivery>>(
    `${base(projectId)}/deliveries${buildQuery({
      status: f.status,
      endpointId: f.endpointId,
      eventId: f.eventId,
      from: f.from,
      to: f.to,
      cursor: f.cursor,
      limit: 25,
    })}`,
  );
}

export function listEventDeliveries(projectId: string, eventId: string): Promise<Page<Delivery>> {
  return api<Page<Delivery>>(`${base(projectId)}/events/${eventId}/deliveries`);
}

export function listAttempts(
  projectId: string,
  deliveryId: string,
): Promise<{ data: DeliveryAttempt[] }> {
  return api<{ data: DeliveryAttempt[] }>(`${base(projectId)}/deliveries/${deliveryId}/attempts`);
}

export function replayDelivery(projectId: string, deliveryId: string) {
  return api<{ replayId: string; deliveryIds: string[] }>(
    `${base(projectId)}/deliveries/${deliveryId}/replay`,
    { method: "POST" },
  );
}

export function replayEvent(projectId: string, eventId: string) {
  return api<{ replayId: string; deliveryIds: string[] }>(
    `${base(projectId)}/events/${eventId}/replay`,
    { method: "POST" },
  );
}

/** dryRun: true returns the count only. Use it to show a preview before the real run. */
export function replayDeadForEndpoint(
  projectId: string,
  endpointId: string,
  opts: { dryRun: boolean; limit?: number },
): Promise<ReplayDeadResult> {
  return api<ReplayDeadResult>(`${base(projectId)}/endpoints/${endpointId}/replay-dead`, {
    method: "POST",
    body: { dryRun: opts.dryRun, limit: opts.limit ?? 500 },
  });
}
