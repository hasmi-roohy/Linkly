import type { NodeExecutor } from "@/features/executions/types";
import { stripeTriggerChannel } from "@/inngest/channels/stripe-trigger";
import { safePublish } from "@/inngest/safe-publish";

type StripeTriggerData = Record<string, unknown>;

export const stripeTriggerExecutor: NodeExecutor<StripeTriggerData> = async ({
  nodeId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][StripeTrigger] Starting Stripe trigger for node:", nodeId);

  await safePublish(
    publish,
    stripeTriggerChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  const result = await step.run(`stripe-trigger-${nodeId}`, async () => context);

  await safePublish(
    publish,
    stripeTriggerChannel().status({
      nodeId,
      status: "success",
    }),
  );

  console.log("[Linkly][StripeTrigger] Completed successfully for node:", nodeId);
  return result;
};
