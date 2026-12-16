import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import prisma from "@/lib/db";
import { topologicalSort } from "./utils";
import { ExecutionStatus, NodeType } from "@/generated/prisma";
import { getExecutor } from "@/features/executions/lib/executor-registry";
import { httpRequestChannel } from "./channels/http-request";
import { manualTriggerChannel } from "./channels/manual-trigger";
import { googleFormTriggerChannel } from "./channels/google-form-trigger";
import { stripeTriggerChannel } from "./channels/stripe-trigger";
import { geminiChannel } from "./channels/gemini";
import { openAiChannel } from "./channels/openai";
import { anthropicChannel } from "./channels/anthropic";
import { discordChannel } from "./channels/discord";
import { slackChannel } from "./channels/slack";

const log = (stage: string, ...args: unknown[]) =>
  console.log(`[Linkly][Workflow] ${stage}`, ...args);

const logError = (stage: string, ...args: unknown[]) =>
  console.error(`[Linkly][Workflow] ${stage}`, ...args);

export const executeWorkflow = inngest.createFunction(
  {
    id: "execute-workflow",
    retries: process.env.NODE_ENV === "production" ? 3 : 0,
    onFailure: async ({ event }) => {
      const eventId = event.data.event.id;

      logError("FAILED", {
        eventId,
        error: event.data.error.message,
        stack: event.data.error.stack,
      });

      // An invalid event may fail before its execution record is created.
      // updateMany safely handles this case without failing the failure handler.
      if (!eventId) return;

      await prisma.execution.updateMany({
        where: { inngestEventId: eventId },
        data: {
          status: ExecutionStatus.FAILED,
          error: event.data.error.message,
          errorStack: event.data.error.stack,
          completedAt: new Date(),
        },
      });
    },
  },
  {
    event: "workflows/execute.workflow",
    channels: [
      httpRequestChannel(),
      manualTriggerChannel(),
      googleFormTriggerChannel(),
      stripeTriggerChannel(),
      geminiChannel(),
      openAiChannel(),
      anthropicChannel(),
      discordChannel(),
      slackChannel(),
    ],
  },
  async ({ event, step, publish }) => {
    const inngestEventId = event.id;
    const workflowId = event.data.workflowId;

    log("START", { workflowId, inngestEventId });

    if (!inngestEventId || !workflowId) {
      throw new NonRetriableError("Event ID or workflow ID is missing");
    }

    await step.run("create-execution", async () => {
      log("Creating execution record...");
      const execution = await prisma.execution.create({
        data: {
          workflowId,
          inngestEventId,
        },
      });
      log("Execution record created", { executionId: execution.id });
      return execution;
    });

    const sortedNodes = await step.run("prepare-workflow", async () => {
      log("Fetching workflow and sorting nodes...");
      const workflow = await prisma.workflow.findUniqueOrThrow({
        where: { id: workflowId },
        include: {
          nodes: true,
          connections: true,
        },
      });

      const sorted = topologicalSort(workflow.nodes, workflow.connections);
      log("Nodes sorted", {
        nodeCount: sorted.length,
        nodeTypes: sorted.map((n) => `${n.type}(${n.id.slice(-6)})`),
      });
      return sorted;
    });

    const userId = await step.run("find-user-id", async () => {
      const workflow = await prisma.workflow.findUniqueOrThrow({
        where: { id: workflowId },
        select: { userId: true },
      });
      log("User found", { userId: workflow.userId });
      return workflow.userId;
    });

    let context = event.data.initialData || {};
    log("Initial context", { keys: Object.keys(context) });

    for (const node of sortedNodes) {
      log(`Executing node`, {
        nodeId: node.id.slice(-6),
        type: node.type,
        dataKeys: Object.keys(node.data as Record<string, unknown>),
      });

      const executor = getExecutor(node.type as NodeType);
      context = await executor({
        data: node.data as Record<string, unknown>,
        nodeId: node.id,
        userId,
        context,
        step,
        publish,
      });

      log(`Node completed`, {
        nodeId: node.id.slice(-6),
        type: node.type,
        contextKeys: Object.keys(context),
      });
    }

    await step.run("update-execution", async () => {
      log("Marking execution as SUCCESS");
      return prisma.execution.update({
        where: { inngestEventId, workflowId },
        data: {
          status: ExecutionStatus.SUCCESS,
          completedAt: new Date(),
          output: context,
        },
      });
    });

    log("COMPLETE", { workflowId });
    return { workflowId, result: context };
  },
);
