"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { openAiChannel } from "@/inngest/channels/openai";
import { inngest } from "@/inngest/client";

export type OpenAiToken = Realtime.Token<
  typeof openAiChannel,
  ["status"]
>;

export async function fetchOpenAiRealtimeToken(): Promise<OpenAiToken | null> {
  try {
    const token = await getSubscriptionToken(inngest, {
      channel: openAiChannel(),
      topics: ["status"],
    });
    return token;
  } catch {
    return null;
  }
}
