import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getSessionUser, unauthorized, handle } from "@/lib/api-utils";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;

  return handle(() =>
    prisma.execution.findUniqueOrThrow({
      where: {
        id,
        workflow: { userId: user.id },
      },
      include: {
        workflow: { select: { id: true, name: true } },
      },
    }),
  );
}
