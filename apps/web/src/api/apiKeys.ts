import { api } from "./client";
import type { ApiKey, ApiKeyScope } from "./types";

export interface CreateApiKeyInput {
  name: string;
  scopes: ApiKeyScope[];
  expiresAt: string | null;
}

export interface CreatedApiKey extends ApiKey {
  key: string;
}

const base = (projectId: string) => `/v1/projects/${projectId}/api-keys`;

export function listApiKeys(projectId: string): Promise<ApiKey[]> {
  return api<{ data: ApiKey[] }>(base(projectId)).then((r) => r.data);
}

export function createApiKey(projectId: string, input: CreateApiKeyInput): Promise<CreatedApiKey> {
  return api<CreatedApiKey>(base(projectId), { method: "POST", body: input });
}

export function revokeApiKey(projectId: string, keyId: string): Promise<void> {
  return api<undefined>(`${base(projectId)}/${keyId}`, { method: "DELETE" });
}
