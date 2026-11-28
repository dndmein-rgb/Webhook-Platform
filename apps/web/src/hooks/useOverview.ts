import { useQuery } from "@tanstack/react-query";
import { loadOverview } from "../api/overview";

export function useOverview(projectId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "overview"],
    queryFn: () => loadOverview(projectId),
    enabled: projectId.length > 0,
    refetchInterval: 15_000,
  });
}
