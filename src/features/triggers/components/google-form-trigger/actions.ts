"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { googleFormTriggerChannel } from "@/inngest/channels/google-form-trigger";
import { inngest } from "@/inngest/client";
import { getSessionUser } from "@/lib/api-utils";

export type GoogleFormTriggerToken = Realtime.Token<
  typeof googleFormTriggerChannel,
  ["status"]
>;

export async function fetchGoogleFormTriggerRealtimeToken(): Promise<GoogleFormTriggerToken | null> {
  if (!(await getSessionUser())) return null;
  try {
    const token = await getSubscriptionToken(inngest, {
      channel: googleFormTriggerChannel(),
      topics: ["status"],
    });
    return token;
  } catch {
    return null;
  }
}
