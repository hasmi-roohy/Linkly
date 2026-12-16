"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { slackChannel } from "@/inngest/channels/slack";
import { inngest } from "@/inngest/client";
import { getSessionUser } from "@/lib/api-utils";

export type SlackToken = Realtime.Token<
  typeof slackChannel,
  ["status"]
>;

export async function fetchSlackRealtimeToken(): Promise<SlackToken | null> {
  if (!(await getSessionUser())) return null;
  try {
    const token = await getSubscriptionToken(inngest, {
      channel: slackChannel(),
      topics: ["status"],
    });
    return token;
  } catch {
    return null;
  }
}
