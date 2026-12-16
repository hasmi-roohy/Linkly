import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { CredentialType } from "@/generated/prisma";
import { encrypt } from "@/lib/encryption";
import {
  getSessionUser,
  unauthorized,
  handle,
  badRequest,
} from "@/lib/api-utils";

const VALID_TYPES = new Set(Object.values(CredentialType));
const publicCredentialFields = { id: true, name: true, type: true, userId: true, createdAt: true, updatedAt: true } as const;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;

  return handle(() =>
    prisma.credential.findUniqueOrThrow({
      where: { id, userId: user.id },
      omit: { value: true },
    }),
  );
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return badRequest("Invalid JSON body");

  const { name, type, value } = body;
  if (!name || typeof name !== "string") return badRequest("Name is required");
  if (value !== undefined && (typeof value !== "string" || value.trim().length === 0)) {
    return badRequest("API key must not be empty");
  }
  if (!VALID_TYPES.has(type)) return badRequest(`Invalid type: ${type}`);

  return handle(() =>
    prisma.credential.update({
      where: { id, userId: user.id },
      data: {
        name,
        type,
        ...(value === undefined ? {} : { value: encrypt(value) }),
      },
      omit: { value: true },
    }),
  );
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;

  return handle(() =>
    prisma.credential.delete({
      where: { id, userId: user.id },
      omit: { value: true },
    }),
  );
}
