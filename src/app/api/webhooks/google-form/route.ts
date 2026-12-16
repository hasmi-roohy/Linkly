import { timingSafeEqual } from "node:crypto";
import { sendWorkflowExecution } from "@/inngest/utils";
import { NodeType } from "@/generated/prisma";
import prisma from "@/lib/db";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const secret = process.env.GOOGLE_FORM_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[Linkly] GOOGLE_FORM_WEBHOOK_SECRET is missing");
    return NextResponse.json({ error: "Google Form webhook is not configured" }, { status: 503 });
  }

  const supplied = request.headers.get("x-linkly-webhook-secret");
  const expectedBytes = Buffer.from(secret);
  const suppliedBytes = Buffer.from(supplied ?? "");
  if (suppliedBytes.length !== expectedBytes.length || !timingSafeEqual(suppliedBytes, expectedBytes)) {
    return NextResponse.json({ error: "Unauthorized webhook" }, { status: 401 });
  }

  const workflowId = request.nextUrl.searchParams.get("workflowId");
  if (!workflowId) {
    return NextResponse.json({ error: "Missing workflowId" }, { status: 400 });
  }

  try {
    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, nodes: { some: { type: NodeType.GOOGLE_FORM_TRIGGER } } },
      select: { id: true },
    });
    if (!workflow) return NextResponse.json({ error: "Workflow not found or Google Form trigger not configured" }, { status: 404 });

    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid Google Form payload" }, { status: 400 });
    }

    await sendWorkflowExecution({
      workflowId,
      initialData: {
        googleForm: {
          formId: body.formId,
          formTitle: body.formTitle,
          responseId: body.responseId,
          timestamp: body.timestamp,
          respondentEmail: body.respondentEmail,
          responses: body.responses,
          raw: body,
        },
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Linkly] Google Form webhook failed", error);
    return NextResponse.json({ error: "Failed to process Google Form submission" }, { status: 500 });
  }
}
