import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as deliveries from "../api/deliveries";
import type { DeliveryFilters } from "../api/deliveries";

export type DeliveryFilterInput = Omit<DeliveryFilters, "cursor">;

export function useDeliveries(projectId: string, filters: DeliveryFilterInput) {
  return useInfiniteQuery({
    queryKey: ["projects", projectId, "deliveries", filters],
    queryFn: ({ pageParam }) => {
      // Build the query without an explicit undefined cursor (exactOptionalPropertyTypes).
      const query: DeliveryFilters =
        pageParam !== undefined ? { ...filters, cursor: pageParam } : { ...filters };
      return deliveries.listDeliveries(projectId, query);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: projectId.length > 0,
    refetchInterval: 10_000,
  });
}

export function useAttempts(projectId: string, deliveryId: string | null) {
  return useQuery({
    queryKey: ["projects", projectId, "deliveries", deliveryId, "attempts"],
    queryFn: () => {
      if (deliveryId === null) throw new Error("No delivery selected");
      return deliveries.listAttempts(projectId, deliveryId);
    },
    enabled: deliveryId !== null,
  });
}

export function useReplay(projectId: string) {
  const qc = useQueryClient();
  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["projects", projectId, "deliveries"] });

  const replayOne = useMutation({
    mutationFn: (deliveryId: string) => deliveries.replayDelivery(projectId, deliveryId),
    onSuccess: invalidate,
  });

  const replayEvent = useMutation({
    mutationFn: (eventId: string) => deliveries.replayEvent(projectId, eventId),
    onSuccess: invalidate,
  });

  return { replayOne, replayEvent };
}
