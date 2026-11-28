import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendTestEvent } from "../api/events";

export function useSendTestEvent(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => sendTestEvent(projectId),
    onSuccess: () => {
      // Refresh the views that show the new event and its delivery.
      void qc.invalidateQueries({ queryKey: ["projects", projectId, "events"] });
      void qc.invalidateQueries({ queryKey: ["projects", projectId, "deliveries"] });
      void qc.invalidateQueries({ queryKey: ["projects", projectId, "overview"] });
    },
  });
}
