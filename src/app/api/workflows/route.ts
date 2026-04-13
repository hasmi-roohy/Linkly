import { NextRequest } from "next/server";
import { generateSlug } from "random-word-slugs";
import prisma from "@/lib/db";
import { NodeType } from "@/generated/prisma";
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
    const { page, pageSize, search } = parsePagination(req.nextUrl.searchParams);

    const [items, totalCount] = await Promise.all([
      prisma.workflow.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        where: {
          userId: user.id,
          name: { contains: search, mode: "insensitive" },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.workflow.count({
        where: {
          userId: user.id,
          name: { contains: search, mode: "insensitive" },
        },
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

export async function POST() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  return handle(() =>
    prisma.workflow.create({
      data: {
        name: generateSlug(3),
        userId: user.id,
        nodes: {
          create: {
            type: NodeType.INITIAL,
            position: { x: 0, y: 0 },
            name: NodeType.INITIAL,
          },
        },
      },
    }),
  );
}
