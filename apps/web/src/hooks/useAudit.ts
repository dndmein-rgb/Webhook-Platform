import { useInfiniteQuery } from "@tanstack/react-query";
import { listAudit } from "../api/audit";

export function useAudit(projectId: string) {
  return useInfiniteQuery({
    queryKey: ["projects", projectId, "audit"],
    queryFn: ({ pageParam }) => listAudit(projectId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: projectId.length > 0,
    refetchInterval: 15_000,
  });
}
