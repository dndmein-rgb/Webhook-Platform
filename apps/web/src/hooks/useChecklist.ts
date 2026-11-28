import { useQuery } from "@tanstack/react-query";
import { listDeliveries } from "../api/deliveries";
import { listEvents } from "../api/events";
import { TEST_EVENT_TYPE } from "../lib/subscriptions";
import { useApiKeys } from "./useApiKeys";
import { useEndpoints } from "./useEndpoints";

export interface ChecklistStep {
  id: "key" | "endpoint" | "test" | "delivered";
  title: string;
  description: string;
  done: boolean;
  href: string;
}

/** Each step is derived from real data, so it ticks itself off. */
export function useChecklist(projectId: string) {
  const enabled = projectId.length > 0;

  const keys = useApiKeys(projectId);
  const endpoints = useEndpoints(projectId);

  const events = useQuery({
    queryKey: ["projects", projectId, "events", "checklist"],
    queryFn: () => listEvents(projectId, undefined),
    enabled,
    refetchInterval: 10_000,
  });
  const succeeded = useQuery({
    queryKey: ["projects", projectId, "deliveries", "checklist-succeeded"],
    queryFn: () => listDeliveries(projectId, { status: "succeeded" }),
    enabled,
    refetchInterval: 10_000,
  });

  const base = `/projects/${projectId}`;
  const hasKey = (keys.data ?? []).some((k) => k.revokedAt === null);
  const hasEndpoint = (endpoints.data?.data.length ?? 0) > 0;
  const sentTest = (events.data?.data ?? []).some((e) => e.type === TEST_EVENT_TYPE);
  const delivered = (succeeded.data?.data.length ?? 0) > 0;

  const steps: ChecklistStep[] = [
    {
      id: "key",
      title: "Create an API key",
      description: "Your backend uses it to send events.",
      done: hasKey,
      href: `${base}/api-keys`,
    },
    {
      id: "endpoint",
      title: "Add an endpoint",
      description: "The URL in your app that receives signed webhooks.",
      done: hasEndpoint,
      href: `${base}/endpoints`,
    },
    {
      id: "test",
      title: "Send a test event",
      description: "Fires a test.ping through the real pipeline.",
      done: sentTest,
      href: `${base}/connect`,
    },
    {
      id: "delivered",
      title: "See a delivery succeed",
      description: "Your endpoint returned 2xx and the platform recorded it.",
      done: delivered,
      href: `${base}/deliveries`,
    },
  ];

  return {
    steps,
    loading: keys.isLoading || endpoints.isLoading || events.isLoading || succeeded.isLoading,
  };
}
