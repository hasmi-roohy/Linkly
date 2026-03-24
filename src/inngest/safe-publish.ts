import type { Realtime } from "@inngest/realtime";

/**
 * Wrapper around Inngest realtime publish() that never throws.
 * In local dev without Inngest Cloud, publish() fails with API errors.
 * This ensures publish failures never crash workflow execution.
 */
export async function safePublish(
  publish: Realtime.PublishFn,
  input: Parameters<Realtime.PublishFn>[0],
): Promise<void> {
  try {
    await publish(input);
  } catch (error) {
    console.warn(
      "[Linkly] Realtime publish failed (non-fatal):",
      error instanceof Error ? error.message : error,
    );
  }
}
