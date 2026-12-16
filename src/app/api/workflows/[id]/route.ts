import { NextRequest } from "next/server";
import type { Node, Edge } from "@xyflow/react";
import prisma from "@/lib/db";
import { validateWorkflowGraph } from "@/lib/workflow-validation";
import { NodeType } from "@/generated/prisma";
import {
  getSessionUser,
  unauthorized,
  handle,
  badRequest,
} from "@/lib/api-utils";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;

  return handle(async () => {
    const workflow = await prisma.workflow.findUniqueOrThrow({
      where: { id, userId: user.id },
      include: { nodes: true, connections: true },
    });

    const nodes: Node[] = workflow.nodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: node.position as { x: number; y: number },
      data: (node.data as Record<string, unknown>) || {},
    }));

    const edges: Edge[] = workflow.connections.map((connection) => ({
      id: connection.id,
      source: connection.fromNodeId,
      target: connection.toNodeId,
      sourceHandle: connection.fromOutput,
      targetHandle: connection.toInput,
    }));

    return { id: workflow.id, name: workflow.name, nodes, edges };
  });
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return badRequest("Invalid JSON body");
  if (Array.isArray(body.nodes) && Array.isArray(body.edges)) {
    const problem = validateWorkflowGraph(body.nodes, body.edges);
    if (problem) return badRequest(problem);
  }

  return handle(async () => {
    // Path A: rename
    if (typeof body.name === "string" && body.nodes === undefined) {
      if (body.name.trim().length === 0) {
        throw new Error("Name is required");
      }
      return prisma.workflow.update({
        where: { id, userId: user.id },
        data: { name: body.name },
      });
    }

    // Path B: save nodes + edges
    if (Array.isArray(body.nodes) && Array.isArray(body.edges)) {
      const workflow = await prisma.workflow.findUniqueOrThrow({
        where: { id, userId: user.id },
      });

      return prisma.$transaction(async (tx) => {
        await tx.node.deleteMany({ where: { workflowId: id } });

        await tx.node.createMany({
          data: body.nodes.map((node: any) => ({
            id: node.id,
            workflowId: id,
            name: node.type || "unknown",
            type: node.type as NodeType,
            position: node.position,
            data: node.data || {},
          })),
        });

        await tx.connection.createMany({
          data: body.edges.map((edge: any) => ({
            workflowId: id,
            fromNodeId: edge.source,
            toNodeId: edge.target,
            fromOutput: edge.sourceHandle || "main",
            toInput: edge.targetHandle || "main",
          })),
        });

        await tx.workflow.update({
          where: { id },
          data: { updatedAt: new Date() },
        });

        return workflow;
      });
    }

    throw new Error("Invalid PATCH body: expected { name } or { nodes, edges }");
  });
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;

  return handle(() =>
    prisma.workflow.delete({
      where: { id, userId: user.id },
    }),
  );
}
