import type { NodeExecutor } from "@/features/executions/types";
import { googleFormTriggerChannel } from "@/inngest/channels/google-form-trigger";
import { safePublish } from "@/inngest/safe-publish";

type GoogleFormTriggerData = Record<string, unknown>;

export const googleFormTriggerExecutor: NodeExecutor<GoogleFormTriggerData> = async ({
  nodeId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][GoogleFormTrigger] Starting Google Form trigger for node:", nodeId);

  await safePublish(
    publish,
    googleFormTriggerChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  const result = await step.run(`google-form-trigger-${nodeId}`, async () => context);

  await safePublish(
    publish,
    googleFormTriggerChannel().status({
      nodeId,
      status: "success",
    }),
  );

  console.log("[Linkly][GoogleFormTrigger] Completed successfully for node:", nodeId);
  return result;
};
