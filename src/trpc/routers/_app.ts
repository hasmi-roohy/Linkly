import { createTRPCRouter, protectedProcedure } from "../init";
import { prisma } from "@/lib/db";
import {inngest} from "@/inngest/client";
export const appRouter = createTRPCRouter({
  getWorkflows: protectedProcedure.query(() => {
     return prisma.workflow.findMany();
  }),
  createWorkflow: protectedProcedure.mutation(async ()=>{
    await inngest.send({
      name:"test/hello.world",
      data:{
        email:"honeyhasmi7412@gmail.com",

      },
    })
      



    return {success:true,message:"job queued"}
  }),
});

export type AppRouter = typeof appRouter;