import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as endpoints from "../api/endpoints";

export const endpointKeys = {
  list: (projectId: string) => ["projects", projectId, "endpoints"] as const,
  health: (projectId: string, id: string) =>
    ["projects", projectId, "endpoints", id, "health"] as const,
};

export function useEndpoints(projectId: string) {
  return useQuery({
    queryKey: endpointKeys.list(projectId),
    queryFn: () => endpoints.listEndpoints(projectId),
    enabled: projectId.length > 0,
    refetchInterval: 10_000,
  });
}

export function useEndpointHealth(projectId: string, id: string) {
  return useQuery({
    queryKey: endpointKeys.health(projectId, id),
    queryFn: () => endpoints.getEndpointHealth(projectId, id),
    enabled: projectId.length > 0 && id.length > 0,
    refetchInterval: 10_000,
  });
}

export function useEndpointMutations(projectId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: endpointKeys.list(projectId) });
    void qc.invalidateQueries({ queryKey: ["projects", projectId, "endpoints"] });
  };

  const create = useMutation({
    mutationFn: (input: endpoints.EndpointInput) => endpoints.createEndpoint(projectId, input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<endpoints.EndpointInput> }) =>
      endpoints.updateEndpoint(projectId, id, input),
    onSuccess: invalidate,
  });
  const pause = useMutation({
    mutationFn: (id: string) => endpoints.pauseEndpoint(projectId, id),
    onSuccess: invalidate,
  });
  const resume = useMutation({
    mutationFn: (id: string) => endpoints.resumeEndpoint(projectId, id),
    onSuccess: invalidate,
  });
  const rotate = useMutation({
    mutationFn: (id: string) => endpoints.rotateEndpointSecret(projectId, id),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => endpoints.deleteEndpoint(projectId, id),
    onSuccess: invalidate,
  });

  return { create, update, pause, resume, rotate, remove };
}
