import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as endpoints from "../api/endpoints";

export const endpointKeys = {
  list: (projectId: string) => ["projects", projectId, "endpoints"] as const,
};

export function useEndpoints(projectId: string) {
  return useQuery({
    queryKey: endpointKeys.list(projectId),
    queryFn: () => endpoints.listEndpoints(projectId),
    enabled: projectId.length > 0,
    refetchInterval: 15_000, // status changes when breakers trip
  });
}

export function useEndpointMutations(projectId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: endpointKeys.list(projectId) });

  const create = useMutation({
    mutationFn: (input: endpoints.CreateEndpointInput) =>
      endpoints.createEndpoint(projectId, input),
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

  return { create, pause, resume, rotate, remove };
}
