import { useQuery } from "@tanstack/react-query";
import { listEventDeliveries } from "../api/deliveries";
import { isTerminal } from "../lib/format";

/**
 * Polls the deliveries created by one event. Polls every 2 seconds while any delivery
 * is still pending or in flight, then stops. Used by the test panel and the event page.
 */
export function useEventDeliveries(projectId: string, eventId: string | null | undefined) {
  return useQuery({
    queryKey: ["projects", projectId, "event-deliveries", eventId],
    queryFn: () => listEventDeliveries(projectId, eventId ?? ""),
    enabled: projectId.length > 0 && !!eventId,
    refetchInterval: (query) => {
      const rows = query.state.data?.data ?? [];
      if (rows.length === 0) return 2_000; // fan-out has not created deliveries yet
      return rows.every((d) => isTerminal(d.status)) ? false : 2_000;
    },
  });
}
