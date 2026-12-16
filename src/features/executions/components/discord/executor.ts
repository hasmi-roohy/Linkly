import { validateHttpFields } from "./validate-http-fields";
import Handlebars from "handlebars";
import { decode } from "html-entities";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { discordChannel } from "@/inngest/channels/discord";
import { safePublish } from "@/inngest/safe-publish";
import ky from "ky";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);

  return safeString;
});

type DiscordData = {
  variableName?: string;
  webhookUrl?: string;
  content?: string;
  username?: string;
};

export const discordExecutor: NodeExecutor<DiscordData> = async ({
  data,
  nodeId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][Discord] Starting executor for node:", nodeId);

  await safePublish(publish,
    discordChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  // --- Validation (all upfront) ---
  console.log("[Linkly][Discord] Validating inputs");

  if (!data.variableName) {
    console.log("[Linkly][Discord] Error: Variable name is missing");
    await safePublish(publish,
      discordChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Discord node: Variable name is missing");
  }

  if (!data.webhookUrl) {
    console.log("[Linkly][Discord] Error: Webhook URL is required");
    await safePublish(publish,
      discordChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Discord node: Webhook URL is required");
  }

  if (!data.content) {
    console.log("[Linkly][Discord] Error: Message content is required");
    await safePublish(publish,
      discordChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Discord node: Message content is required");
  }

  try {
    validateHttpFields(data.content, context);
    const content = decode(Handlebars.compile(data.content)(context));
    const username = data.username
      ? decode(Handlebars.compile(data.username)(context))
      : undefined;

    console.log("[Linkly][Discord] Sending webhook to Discord");

    const result = await step.run(`discord-webhook-${nodeId}`, async () => {
      await ky.post(data.webhookUrl!, {
        json: {
          content: content.slice(0, 2000), // Discord's max message length
          username,
        },
      });

      return {
        ...context,
        [data.variableName!]: {
          messageContent: content.slice(0, 2000),
        },
      };
    });

    console.log("[Linkly][Discord] Success for node:", nodeId);

    await safePublish(publish,
      discordChannel().status({
        nodeId,
        status: "success",
      }),
    );

    return result;
  } catch (error) {
    console.log("[Linkly][Discord] Error for node:", nodeId, error);

    await safePublish(publish,
      discordChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw error;
  }
};
