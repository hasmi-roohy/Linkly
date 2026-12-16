import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { CredentialType } from "@/generated/prisma";
import { encrypt } from "@/lib/encryption";
import {
  getSessionUser,
  unauthorized,
  handle,
  badRequest,
  parsePagination,
} from "@/lib/api-utils";

const VALID_TYPES = new Set(Object.values(CredentialType));

const publicCredentialFields = { id: true, name: true, type: true, userId: true, createdAt: true, updatedAt: true } as const;

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  return handle(async () => {
    const params = req.nextUrl.searchParams;
    const typeParam = params.get("type");

    // ?type=OPENAI — used by AI node dialogs
    if (typeParam) {
      if (!VALID_TYPES.has(typeParam as CredentialType)) {
        throw new Error(`Invalid credential type: ${typeParam}`);
      }
      return prisma.credential.findMany({
        where: { type: typeParam as CredentialType, userId: user.id },
        select: publicCredentialFields,
        orderBy: { updatedAt: "desc" },
        omit: { value: true },
      });
    }

    // Paginated list
    const { page, pageSize, search } = parsePagination(params);
    const [items, totalCount] = await Promise.all([
      prisma.credential.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: publicCredentialFields,
        where: {
          userId: user.id,
          name: { contains: search, mode: "insensitive" },
        },
        orderBy: { updatedAt: "desc" },
        omit: { value: true },
      }),
      prisma.credential.count({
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

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => null);
  if (!body) return badRequest("Invalid JSON body");

  const { name, type, value } = body;
  if (!name || typeof name !== "string") return badRequest("Name is required");
  if (!value || typeof value !== "string") return badRequest("Value is required");
  if (!VALID_TYPES.has(type)) return badRequest(`Invalid type: ${type}`);

  return handle(() =>
    prisma.credential.create({
      data: {
        name,
        userId: user.id,
        type,
        value: encrypt(value),
      },
      omit: { value: true },
    }),
  );
}
