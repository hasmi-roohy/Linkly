import toposort from "toposort";
import { NodeType } from "@/generated/prisma";

const validNodeTypes = new Set<string>(Object.values(NodeType));

export function validateWorkflowGraph(
  nodes: unknown[],
  edges: unknown[],
): string | null {
  if (nodes.length > 100 || edges.length > 200) {
    return "Workflow exceeds the limit of 100 nodes and 200 connections";
  }

  const nodeIds = new Set<string>();
  for (const item of nodes) {
    if (!item || typeof item !== "object") return "Invalid node";
    const node = item as Record<string, unknown>;
    if (typeof node.id !== "string" || !node.id.trim() || nodeIds.has(node.id)) {
      return "Node IDs must be nonempty and unique";
    }
    if (typeof node.type !== "string" || !validNodeTypes.has(node.type)) {
      return "Invalid node type";
    }
    if (!node.position || typeof node.position !== "object") {
      return "Invalid node position";
    }
    const position = node.position as Record<string, unknown>;
    if (typeof position.x !== "number" || !Number.isFinite(position.x)
      || typeof position.y !== "number" || !Number.isFinite(position.y)) {
      return "Node positions must contain finite x and y coordinates";
    }
    if (node.data !== undefined && (node.data === null || typeof node.data !== "object" || Array.isArray(node.data))) {
      return "Node data must be an object";
    }
    nodeIds.add(node.id);
  }

  const edgesForSort: [string, string][] = [];
  const edgeIds = new Set<string>();
  for (const item of edges) {
    if (!item || typeof item !== "object") return "Invalid connection";
    const edge = item as Record<string, unknown>;
    if (typeof edge.source !== "string" || typeof edge.target !== "string"
      || !nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      return "Connections must reference nodes in the same workflow";
    }
    if (edge.source === edge.target) return "A node cannot connect to itself";
    if ((edge.sourceHandle != null && typeof edge.sourceHandle !== "string")
      || (edge.targetHandle != null && typeof edge.targetHandle !== "string")) {
      return "Invalid connection handle";
    }
    const id = [edge.source, edge.target, edge.sourceHandle ?? "main", edge.targetHandle ?? "main"].join("\u0000");
    if (edgeIds.has(id)) return "Duplicate connection";
    edgeIds.add(id);
    edgesForSort.push([edge.source, edge.target]);
  }

  try {
    toposort.array(Array.from(nodeIds), edgesForSort);
  } catch {
    return "Workflow contains a cycle";
  }
  return null;
}
