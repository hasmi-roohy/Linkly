import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import {
  getSessionUser,
  unauthorized,
  handle,
  parsePagination,
} from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  return handle(async () => {
    const { page, pageSize } = parsePagination(req.nextUrl.searchParams);

    const [items, totalCount] = await Promise.all([
      prisma.execution.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        where: { workflow: { userId: user.id } },
        orderBy: { startedAt: "desc" },
        include: {
          workflow: { select: { id: true, name: true } },
        },
      }),
      prisma.execution.count({
        where: { workflow: { userId: user.id } },
      }),
    ]);

    const totalPages = Math.ceil(totalCount / pageSize);
    return {
      items,
      page,
      pageSize,
      totalCount,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  });
}
