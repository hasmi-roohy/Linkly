import type { NodeExecutor } from "@/features/executions/types";
import { manualTriggerChannel } from "@/inngest/channels/manual-trigger";
import { safePublish } from "@/inngest/safe-publish";

type ManualTriggerData = Record<string, unknown>;

export const manualTriggerExecutor: NodeExecutor<ManualTriggerData> = async ({
  nodeId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][ManualTrigger] Starting manual trigger for node:", nodeId);

  await safePublish(
    publish,
    manualTriggerChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  const result = await step.run(`manual-trigger-${nodeId}`, async () => context);

  await safePublish(
    publish,
    manualTriggerChannel().status({
      nodeId,
      status: "success",
    }),
  );

  console.log("[Linkly][ManualTrigger] Completed successfully for node:", nodeId);
  return result;
};
