import { api } from "./client";
import type { Endpoint, EndpointHealth, Page } from "./types";

export interface EndpointInput {
  url: string;
  eventTypes: string[];
  timeoutMs: number;
  rateLimitPerMin: number | null;
}

export interface CreatedEndpoint extends Endpoint {
  signingSecret: string;
}

export interface RotatedSecret {
  secretVersion: number;
  signingSecret: string;
  previousSecretExpiresAt: string;
  graceHours: number;
}

const base = (projectId: string) => `/v1/projects/${projectId}/endpoints`;

export function listEndpoints(projectId: string): Promise<Page<Endpoint>> {
  return api<{ data: Endpoint[] }>(base(projectId)).then((r) => ({
    data: r.data,
    nextCursor: null,
  }));
}

export function createEndpoint(projectId: string, input: EndpointInput): Promise<CreatedEndpoint> {
  return api<CreatedEndpoint>(base(projectId), { method: "POST", body: input });
}

export function updateEndpoint(
  projectId: string,
  id: string,
  input: Partial<EndpointInput>,
): Promise<Endpoint> {
  return api<Endpoint>(`${base(projectId)}/${id}`, { method: "PATCH", body: input });
}

export function getEndpointHealth(projectId: string, id: string): Promise<EndpointHealth> {
  return api<EndpointHealth>(`${base(projectId)}/${id}/health`);
}

export function pauseEndpoint(projectId: string, id: string): Promise<Endpoint> {
  return api<Endpoint>(`${base(projectId)}/${id}/pause`, { method: "POST" });
}

export function resumeEndpoint(projectId: string, id: string): Promise<Endpoint> {
  return api<Endpoint>(`${base(projectId)}/${id}/resume`, { method: "POST" });
}

export function rotateEndpointSecret(projectId: string, id: string): Promise<RotatedSecret> {
  return api<RotatedSecret>(`${base(projectId)}/${id}/secrets/rotate`, { method: "POST" });
}

export function deleteEndpoint(projectId: string, id: string): Promise<void> {
  return api<undefined>(`${base(projectId)}/${id}`, { method: "DELETE" });
}
