import type { Realtime } from "@inngest/realtime";
import { useInngestSubscription } from "@inngest/realtime/hooks";
import { useCallback, useEffect, useState } from "react";
import type { NodeStatus } from "@/components/react-flow/node-status-indicator";

interface UseNodeStatusOptions {
  nodeId: string;
  channel: string;
  topic: string;
  refreshToken: () => Promise<Realtime.Subscribe.Token | null>;
}

export function useNodeStatus({
  nodeId,
  channel,
  topic,
  refreshToken,
}: UseNodeStatusOptions) {
  const [status, setStatus] = useState<NodeStatus>("initial");
  const [realtimeAvailable, setRealtimeAvailable] = useState(true);

  const safeRefreshToken = useCallback(async () => {
    const token = await refreshToken();
    if (token === null) {
      setRealtimeAvailable(false);
      throw new Error("Inngest Realtime unavailable");
    }
    return token;
  }, [refreshToken]);

  const { data } = useInngestSubscription({
    refreshToken: safeRefreshToken,
    enabled: realtimeAvailable,
  });

  useEffect(() => {
    if (!data?.length) {
      return;
    }

    // Find the latest message for this node
    const latestMessage = data
      .filter(
        (msg) =>
          msg.kind === "data" &&
          msg.channel === channel &&
          msg.topic === topic &&
          msg.data.nodeId === nodeId,
      )
      .sort((a, b) => {
        if (a.kind === "data" && b.kind === "data") {
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
        return 0;
      })[0];

    if (latestMessage?.kind === "data") {
      setStatus(latestMessage.data.status as NodeStatus);
    }
  }, [data, nodeId, channel, topic]);

  return status;
}
