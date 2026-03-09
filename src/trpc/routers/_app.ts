import { baseProcedure,createTRPCRouter, protectedProcedure } from "../init";
import { prisma } from "@/lib/db";
import { inngest } from "@/inngest/client";
import { google } from "@ai-sdk/google";
import { generateText } from "ai";

export const appRouter = createTRPCRouter({
  testAi: baseProcedure.mutation(async () => {
   await inngest.send({
    name:"execute/ai",
  })
  }),

  getWorkflows: protectedProcedure.query(() => {
    return prisma.workflow.findMany();
  }),

  createWorkflow: protectedProcedure.mutation(async () => {
    await inngest.send({
      name: "test/hello.world",
      data: {
        email: "honeyhasmi7412@gmail.com",
      },
    });
    return { success: true, message: "job queued" };
  }),
});

export type AppRouter = typeof appRouter;