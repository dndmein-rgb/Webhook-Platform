import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import * as events from "../api/events";

export function useEvents(projectId: string) {
  return useInfiniteQuery({
    queryKey: ["projects", projectId, "events"],
    queryFn: ({ pageParam }) => events.listEvents(projectId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: projectId.length > 0,
  });
}

export function useEvent(projectId: string, eventId: string) {
  return useQuery({
    queryKey: ["projects", projectId, "events", eventId],
    queryFn: () => events.getEvent(projectId, eventId),
    enabled: eventId.length > 0,
  });
}
