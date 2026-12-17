import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { sendWorkflowExecution } from "@/inngest/utils";
import { getSessionUser, unauthorized, handle } from "@/lib/api-utils";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;

  return handle(async () => {
    // Ensure the workflow belongs to this user
    const workflow = await prisma.workflow.findUniqueOrThrow({
      where: { id, userId: user.id },
    });

    const { ids } = await sendWorkflowExecution({ workflowId: id });

    return { ...workflow, eventId: ids[0] };
  });
}
