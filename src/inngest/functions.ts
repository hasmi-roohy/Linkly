import { inngest } from "./client";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";
import * as Sentry from "@sentry/nextjs"; // ✅ Missing import added

const google = createGoogleGenerativeAI();
const openai = createOpenAI();
const anthropic = createAnthropic();

export const execute = inngest.createFunction(
  { id: "execute-ai" },
  { event: "execute/ai" },
  async ({ event, step }) => {
    await step.sleep("pretend", "5s");

    Sentry.logger.info("User triggered test log", { log_source: "sentry_test" });
    console.warn("something is missing");
    console.error("This is an error message and i want to track");

    const { steps: geminiSteps } = await step.ai.wrap("gemini-generate-text", generateText, {
      model: google("gemini-2.5-flash"),
      system: "you are a helpful assistant",
      prompt: "what is 2+2?",
      experimental_telemetry: { isEnabled: true, functionId: "gemini-generate-text" },
    });

    const { steps: openaiSteps } = await step.ai.wrap("openai-generate-text", generateText, {
      model: openai("gpt-4"),
      system: "you are a helpful assistant",
      prompt: "what is 2+2?",
      experimental_telemetry: { isEnabled: true, functionId: "openai-generate-text" },
    });

    const { steps: anthropicSteps } = await step.ai.wrap("anthropic-generate-text", generateText, {
      model: anthropic("claude-sonnet-4-5"),
      system: "you are a helpful assistant",
      prompt: "what is 2+2?",
      experimental_telemetry: { isEnabled: true, functionId: "anthropic-generate-text" },
    });

    return { geminiSteps, openaiSteps, anthropicSteps };
  }
);