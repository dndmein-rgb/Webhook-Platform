import { api, buildQuery } from "./client";
import type { Delivery, DeliveryAttempt, DeliveryStatus, Page } from "./types";

export interface DeliveryFilters {
  status?: DeliveryStatus;
  endpointId?: string;
  eventId?: string;
  cursor?: string;
}

export interface ReplayResult {
  replayId: string;
  deliveryIds: string[];
}

const base = (projectId: string) => `/v1/projects/${projectId}`;

export function listDeliveries(projectId: string, f: DeliveryFilters): Promise<Page<Delivery>> {
  return api<Page<Delivery>>(
    `${base(projectId)}/deliveries${buildQuery({
      status: f.status,
      endpointId: f.endpointId,
      eventId: f.eventId,
      cursor: f.cursor,
      limit: 25,
    })}`,
  );
}

export function listAttempts(
  projectId: string,
  deliveryId: string,
): Promise<{ data: DeliveryAttempt[] }> {
  return api<{ data: DeliveryAttempt[] }>(`${base(projectId)}/deliveries/${deliveryId}/attempts`);
}

export function replayDelivery(projectId: string, deliveryId: string): Promise<ReplayResult> {
  return api<ReplayResult>(`${base(projectId)}/deliveries/${deliveryId}/replay`, {
    method: "POST",
  });
}

export function replayEvent(projectId: string, eventId: string): Promise<ReplayResult> {
  return api<ReplayResult>(`${base(projectId)}/events/${eventId}/replay`, { method: "POST" });
}
