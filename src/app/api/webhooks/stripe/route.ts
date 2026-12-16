import { createHmac, timingSafeEqual } from "node:crypto";
import { sendWorkflowExecution } from "@/inngest/utils";
import prisma from "@/lib/db";
import { NodeType } from "@/generated/prisma";
import { type NextRequest, NextResponse } from "next/server";

function validStripeSignature(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = header.split(",").map((entry) => entry.trim().split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  const timestampNumber = Number(timestamp);
  if (!Number.isSafeInteger(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest();
  return signatures.some((signature) => {
    if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
    return timingSafeEqual(Buffer.from(signature, "hex"), expected);
  });
}

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[Linkly] STRIPE_WEBHOOK_SECRET is missing");
    return NextResponse.json({ error: "Stripe webhook is not configured" }, { status: 503 });
  }

  const workflowId = request.nextUrl.searchParams.get("workflowId");
  if (!workflowId) {
    return NextResponse.json({ error: "Missing workflowId" }, { status: 400 });
  }

  const payload = await request.text();
  if (!validStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
  }

  try {
    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, nodes: { some: { type: NodeType.STRIPE_TRIGGER } } },
      select: { id: true },
    });
    if (!workflow) return NextResponse.json({ error: "Workflow not found or Stripe trigger not configured" }, { status: 404 });

    const event = JSON.parse(payload) as {
      id?: string;
      type?: string;
      created?: number;
      livemode?: boolean;
      data?: { object?: unknown };
    };
    if (typeof event.id !== "string" || typeof event.type !== "string") {
      return NextResponse.json({ error: "Invalid Stripe event" }, { status: 400 });
    }

    await sendWorkflowExecution({
      workflowId,
      initialData: {
        stripe: {
          eventId: event.id,
          eventType: event.type,
          timestamp: event.created,
          livemode: event.livemode,
          raw: event.data?.object,
        },
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Linkly] Stripe webhook failed", error);
    return NextResponse.json({ error: "Failed to process Stripe event" }, { status: 500 });
  }
}
