import { realtimeMiddleware } from "@inngest/realtime/middleware";
import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "linkly",
  // Keep local events on the dev server even if it is still starting.
  // Respect explicit Inngest configuration and leave production unchanged.
  ...(process.env.NODE_ENV === "development" &&
    !process.env.INNGEST_DEV &&
    !process.env.INNGEST_BASE_URL &&
    !process.env.INNGEST_EVENT_API_BASE_URL &&
    !process.env.INNGEST_API_BASE_URL
    ? { isDev: true, baseUrl: "http://127.0.0.1:8288" }
    : {}),
  middleware: [realtimeMiddleware()],
});
