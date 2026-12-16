import prisma from "@/lib/db";
import { sendWorkflowExecution } from "@/inngest/utils";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const workflowId = url.searchParams.get("workflowId");

    if (!workflowId) {
      return NextResponse.json(
        { success: false, error: "Missing required query parameter: workflowId" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    if (!body?.responses || typeof body.responses !== "object" || Array.isArray(body.responses)) {
      return NextResponse.json(
        { success: false, error: "Expected form responses" },
        { status: 400 },
      );
    }

    const trigger = await prisma.node.findFirst({
      where: { workflowId, type: "GOOGLE_FORM_TRIGGER" },
      select: { id: true },
    });
    if (!trigger) {
      return NextResponse.json(
        { success: false, error: "Google Form trigger not found" },
        { status: 404 },
      );
    }

    const formData = {
      formId: body.formId,
      formTitle: body.formTitle,
      responseId: body.responseId,
      timestamp: body.timestamp,
      respondentEmail: body.respondentEmail,
      responses: body.responses,
      raw: body,
    };

    // Trigger an Inngest job
    const { ids } = await sendWorkflowExecution({
      workflowId,
      initialData: {
        googleForm: formData,
      },
    });

    return NextResponse.json(
      { success: true, eventId: ids[0] },
      { status: 200 },
    );
  } catch (error) {
    console.error("Google form webhook error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process Google Form submission" },
      { status: 500 },
    );
  }
};
