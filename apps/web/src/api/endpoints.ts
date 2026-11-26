import { api } from "./client";
import type { Endpoint, Page } from "./types";

export interface CreateEndpointInput {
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
}

const base = (projectId: string) => `/v1/projects/${projectId}/endpoints`;

export function listEndpoints(projectId: string): Promise<Page<Endpoint>> {
  return api<{ data: Endpoint[] }>(base(projectId)).then((r) => ({
    data: r.data,
    nextCursor: null,
  }));
}

export function createEndpoint(
  projectId: string,
  input: CreateEndpointInput,
): Promise<CreatedEndpoint> {
  return api<CreatedEndpoint>(base(projectId), { method: "POST", body: input });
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
