import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as events from "../api/events";
import type { EventFilters } from "../api/events";

export function useEvents(projectId: string, filters: EventFilters = {}) {
  const key = { type: filters.type ?? null, from: filters.from ?? null, to: filters.to ?? null };
  return useInfiniteQuery({
    queryKey: ["projects", projectId, "events", key],
    queryFn: ({ pageParam }) => events.listEvents(projectId, pageParam, filters),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: projectId.length > 0,
    refetchInterval: 15_000,
  });
}

export function useEvent(projectId: string, eventId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "events", eventId],
    queryFn: () => events.getEvent(projectId, eventId),
    enabled: eventId.length > 0,
  });
}

export function useDeleteEvent(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => events.deleteEvent(projectId, eventId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["projects", projectId, "events"] });
      void qc.invalidateQueries({ queryKey: ["projects", projectId, "deliveries"] });
    },
  });
}
