import { api } from "./client";
import type { Delivery, Endpoint } from "./types";

export interface OverviewData {
  endpoints: Endpoint[];
  deadDeliveries: Delivery[];
  pendingDeliveries: Delivery[];
}

const base = (projectId: string) => `/v1/projects/${projectId}`;

export async function loadOverview(projectId: string): Promise<OverviewData> {
  const [endpoints, dead, pending] = await Promise.all([
    api<{ data: Endpoint[] }>(`${base(projectId)}/endpoints`),
    api<{ data: Delivery[] }>(`${base(projectId)}/deliveries?status=dead&limit=10`),
    api<{ data: Delivery[] }>(`${base(projectId)}/deliveries?status=pending&limit=100`),
  ]);
  return {
    endpoints: endpoints.data,
    deadDeliveries: dead.data,
    pendingDeliveries: pending.data,
  };
}
