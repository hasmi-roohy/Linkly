import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { NodeExecutor } from "@/features/executions/types";
import { geminiChannel } from "@/inngest/channels/gemini";
import { safePublish } from "@/inngest/safe-publish";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);

  return safeString;
});

type GeminiData = {
  variableName?: string;
  credentialId?: string;
  systemPrompt?: string;
  userPrompt?: string;
};

export const geminiExecutor: NodeExecutor<GeminiData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][Gemini] Starting execution for node", nodeId);

  await safePublish(publish,
    geminiChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  console.log("[Linkly][Gemini] Validating inputs for node", nodeId);

  if (!data.variableName) {
    await safePublish(publish,
      geminiChannel().status({
        nodeId,
        status: "error",
      })
    );
    throw new NonRetriableError("Gemini node: Variable name is missing");
  }

  if (!data.credentialId) {
    await safePublish(publish,
      geminiChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Gemini node: Credential is required");
  }

  if (!data.userPrompt) {
    await safePublish(publish,
      geminiChannel().status({
        nodeId,
        status: "error",
      })
    );
    throw new NonRetriableError("Gemini node: User prompt is missing");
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
      geminiChannel().status({
        nodeId,
        status: "error",
      })
    );
    throw new NonRetriableError("Gemini node: Credential not found");
  }

  const google = createGoogleGenerativeAI({
    apiKey: decrypt(credential.value),
  });

  try {
    console.log("[Linkly][Gemini] Generating text for node", nodeId);

    const { steps } = await step.ai.wrap(
      `gemini-generate-text-${nodeId}`,
      generateText,
      {
        model: google("gemini-2.5-flash"),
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
      geminiChannel().status({
        nodeId,
        status: "success",
      }),
    );

    console.log("[Linkly][Gemini] Success for node", nodeId);

    return {
      ...context,
      [data.variableName]: {
        text,
      },
    }
  } catch (error) {
    console.log("[Linkly][Gemini] Error for node", nodeId, error);

    await safePublish(publish,
      geminiChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw error;
  }
};
