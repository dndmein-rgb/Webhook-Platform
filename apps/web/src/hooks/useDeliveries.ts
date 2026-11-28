import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as deliveries from "../api/deliveries";
import type { DeliveryFilters } from "../api/deliveries";

export type DeliveryFilterInput = Omit<DeliveryFilters, "cursor">;

export function useDeliveries(projectId: string, filters: DeliveryFilterInput) {
  const key = {
    status: filters.status ?? null,
    eventId: filters.eventId ?? null,
    endpointId: filters.endpointId ?? null,
    from: filters.from ?? null,
    to: filters.to ?? null,
  };

  return useInfiniteQuery({
    queryKey: ["projects", projectId, "deliveries", key],
    queryFn: ({ pageParam }) =>
      deliveries.listDeliveries(projectId, {
        ...filters,
        ...(pageParam !== undefined ? { cursor: pageParam } : {}),
      }),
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
    refetchInterval: 5_000,
  });
}

export function useReplay(projectId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["projects", projectId, "deliveries"] });
    void qc.invalidateQueries({ queryKey: ["projects", projectId, "event-deliveries"] });
  };

  const replayOne = useMutation({
    mutationFn: (deliveryId: string) => deliveries.replayDelivery(projectId, deliveryId),
    onSuccess: invalidate,
  });

  const replayEvent = useMutation({
    mutationFn: (eventId: string) => deliveries.replayEvent(projectId, eventId),
    onSuccess: invalidate,
  });

  const replayDeadPreview = useMutation({
    mutationFn: (endpointId: string) =>
      deliveries.replayDeadForEndpoint(projectId, endpointId, { dryRun: true }),
  });

  const replayDeadRun = useMutation({
    mutationFn: (endpointId: string) =>
      deliveries.replayDeadForEndpoint(projectId, endpointId, { dryRun: false }),
    onSuccess: invalidate,
  });

  return { replayOne, replayEvent, replayDeadPreview, replayDeadRun };
}
