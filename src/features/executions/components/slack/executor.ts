import Handlebars from "handlebars";
import { decode } from "html-entities";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { slackChannel } from "@/inngest/channels/slack";
import { safePublish } from "@/inngest/safe-publish";
import ky from "ky";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);

  return safeString;
});

type SlackData = {
  variableName?: string;
  webhookUrl?: string;
  content?: string;
};

export const slackExecutor: NodeExecutor<SlackData> = async ({
  data,
  nodeId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][Slack] Starting executor for node:", nodeId);

  await safePublish(publish,
    slackChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  // --- Validation (all upfront) ---
  console.log("[Linkly][Slack] Validating inputs");

  if (!data.variableName) {
    console.log("[Linkly][Slack] Error: Variable name is missing");
    await safePublish(publish,
      slackChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Slack node: Variable name is missing");
  }

  if (!data.webhookUrl) {
    console.log("[Linkly][Slack] Error: Webhook URL is required");
    await safePublish(publish,
      slackChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Slack node: Webhook URL is required");
  }

  if (!data.content) {
    console.log("[Linkly][Slack] Error: Message content is required");
    await safePublish(publish,
      slackChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Slack node: Message content is required");
  }

  // --- Template & decode ---
  const rawContent = Handlebars.compile(data.content)(context);
  const content = decode(rawContent);

  try {
    console.log("[Linkly][Slack] Sending webhook to Slack");

    const result = await step.run(`slack-webhook-${nodeId}`, async () => {
      await ky.post(data.webhookUrl!, {
        json: {
          text: content, // Slack Incoming Webhooks require "text", not "content"
        },
      });

      return {
        ...context,
        [data.variableName!]: {
          messageContent: content.slice(0, 2000),
        },
      };
    });

    console.log("[Linkly][Slack] Success for node:", nodeId);

    await safePublish(publish,
      slackChannel().status({
        nodeId,
        status: "success",
      }),
    );

    return result;
  } catch (error) {
    console.log("[Linkly][Slack] Error for node:", nodeId, error);

    await safePublish(publish,
      slackChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw error;
  }
};
