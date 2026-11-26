import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as apiKeys from "../api/apiKeys.js";

export const apiKeyQueryKey = (projectId: string) => ["projects", projectId, "api-keys"] as const;

export function useApiKeys(projectId: string) {
  return useQuery({
    queryKey: apiKeyQueryKey(projectId),
    queryFn: () => apiKeys.listApiKeys(projectId),
    enabled: projectId.length > 0,
  });
}

export function useApiKeyMutations(projectId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: apiKeyQueryKey(projectId) });

  const create = useMutation({
    mutationFn: (input: apiKeys.CreateApiKeyInput) => apiKeys.createApiKey(projectId, input),
    onSuccess: invalidate,
  });
  const revoke = useMutation({
    mutationFn: (keyId: string) => apiKeys.revokeApiKey(projectId, keyId),
    onSuccess: invalidate,
  });

  return { create, revoke };
}
