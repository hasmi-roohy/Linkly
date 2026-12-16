import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import type { NodeExecutor } from "@/features/executions/types";
import { openAiChannel } from "@/inngest/channels/openai";
import { safePublish } from "@/inngest/safe-publish";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);

  return safeString;
});

type OpenAiData = {
  variableName?: string;
  credentialId?: string;
  systemPrompt?: string;
  userPrompt?: string;
};

export const openAiExecutor: NodeExecutor<OpenAiData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][OpenAI] Starting execution for node", nodeId);

  await safePublish(publish,
    openAiChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  console.log("[Linkly][OpenAI] Validating inputs for node", nodeId);

  if (!data.variableName) {
    await safePublish(publish,
      openAiChannel().status({
        nodeId,
        status: "error",
      })
    );
    throw new NonRetriableError("OpenAi node: Variable name is missing");
  }

  if (!data.credentialId) {
    await safePublish(publish,
      openAiChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("OpenAi node: Credential is required");
  }

  if (!data.userPrompt) {
    await safePublish(publish,
      openAiChannel().status({
        nodeId,
        status: "error",
      })
    );
    throw new NonRetriableError("OpenAi node: User prompt is missing");
  }

  const systemPrompt = data.systemPrompt
    ? Handlebars.compile(data.systemPrompt)(context)
    : "You are a helpful assistant.";
  const userPrompt = Handlebars.compile(data.userPrompt)(context);

  const credential = await step.run(`get-credential-${nodeId}`, () => {
    return prisma.credential.findUnique({
      where: {
        id: data.credentialId,
        userId,
      },
    });
  });

  if (!credential) {
    await safePublish(publish,
      openAiChannel().status({
        nodeId,
        status: "error",
      })
    );
    throw new NonRetriableError("OpenAI node: Credential not found");
  }

  const openai = createOpenAI({
    apiKey: decrypt(credential.value),
  });

  try {
    console.log("[Linkly][OpenAI] Generating text for node", nodeId);

    const { steps } = await step.ai.wrap(
      `openai-generate-text-${nodeId}`,
      generateText,
      {
        model: openai("gpt-4o-mini"),
        system: systemPrompt,
        prompt: userPrompt,
        experimental_telemetry: {
          isEnabled: true,
          recordInputs: true,
          recordOutputs: true,
        },
      },
    );

    const text =
      steps[0].content[0].type === "text"
        ? steps[0].content[0].text
        : "";

    await safePublish(publish,
      openAiChannel().status({
        nodeId,
        status: "success",
      }),
    );

    console.log("[Linkly][OpenAI] Success for node", nodeId);

    return {
      ...context,
      [data.variableName]: {
        text,
      },
    }
  } catch (error) {
    console.log("[Linkly][OpenAI] Error for node", nodeId, error);

    await safePublish(publish,
      openAiChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw error;
  }
};
