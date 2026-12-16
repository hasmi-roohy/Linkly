"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { anthropicChannel } from "@/inngest/channels/anthropic";
import { inngest } from "@/inngest/client";
import { getSessionUser } from "@/lib/api-utils";

export type AnthropicToken = Realtime.Token<
  typeof anthropicChannel,
  ["status"]
>;

export async function fetchAnthropicRealtimeToken(): Promise<AnthropicToken | null> {
  if (!(await getSessionUser())) return null;
  try {
    const token = await getSubscriptionToken(inngest, {
      channel: anthropicChannel(),
      topics: ["status"],
    });
    return token;
  } catch {
    return null;
  }
}
