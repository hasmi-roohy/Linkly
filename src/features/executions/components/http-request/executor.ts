import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import ky, { type Options as KyOptions } from "ky";
import type { NodeExecutor } from "@/features/executions/types";
import { httpRequestChannel } from "@/inngest/channels/http-request";
import { safePublish } from "@/inngest/safe-publish";
import { validateOutboundUrl } from "@/lib/outbound-url";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);

  return safeString;
});

type HttpRequestData = {
  variableName?: string;
  endpoint?: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: string;
};

export const httpRequestExecutor: NodeExecutor<HttpRequestData> = async ({
  data,
  nodeId,
  context,
  step,
  publish,
}) => {
  console.log("[Linkly][HTTP] Starting HTTP request executor for node:", nodeId);

  await safePublish(
    publish,
    httpRequestChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  try {
    const result = await step.run(`http-request-${nodeId}`, async () => {
      if (!data.endpoint) {
        console.log("[Linkly][HTTP] Error: No endpoint configured for node:", nodeId);
        throw new NonRetriableError("HTTP Request node: No endpoint configured");
      }

      if (!data.variableName) {
        console.log("[Linkly][HTTP] Error: Variable name not configured for node:", nodeId);
        throw new NonRetriableError("HTTP Request node: Variable name not configured");
      }

      if (!data.method) {
        console.log("[Linkly][HTTP] Error: Method not configured for node:", nodeId);
        throw new NonRetriableError("HTTP Request node: Method not configured");
      }

      const endpoint = await validateOutboundUrl(Handlebars.compile(data.endpoint)(context));
      const method = data.method;

      console.log("[Linkly][HTTP] Executing", method, "request to:", endpoint);

      const options: KyOptions = { method, redirect: "error", retry: { limit: 0 }, timeout: 15000 };

      if (["POST", "PUT", "PATCH"].includes(method)) {
        const resolved = Handlebars.compile(data.body || "{}")(context);
        JSON.parse(resolved);
        options.body = resolved;
        options.headers = {
          "Content-Type": "application/json",
        };
      }

      const response = await ky(endpoint, options);
      const contentType = response.headers.get("content-type");
      const responseData = contentType?.includes("application/json")
        ? await response.json()
        : await response.text();

      const responsePayload = {
        httpResponse: {
          status: response.status,
          statusText: response.statusText,
          data: responseData,
        },
      };

      console.log("[Linkly][HTTP] Request succeeded with status:", response.status);

      return {
        ...context,
        [data.variableName]: responsePayload,
      }
    });

    await safePublish(
      publish,
      httpRequestChannel().status({
        nodeId,
        status: "success",
      }),
    );

    console.log("[Linkly][HTTP] Completed successfully for node:", nodeId);
    return result;
  } catch (error) {
    console.log("[Linkly][HTTP] Error for node:", nodeId, error);

    await safePublish(
      publish,
      httpRequestChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw error;
  }
};
