import { trpc, getQueryClient, caller } from "@/trpc/server";
import { Client } from "./client";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

const Page = async () => {
  const queryClient = getQueryClient();
  const users = await caller.getUsers();
  void queryClient.prefetchQuery(trpc.getUsers.queryOptions());

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div style={{ padding: 20 }}>
        <Suspense fallback={<div>Loading...</div>}>
          <Client users={users} />
        </Suspense>
      </div>
    </HydrationBoundary>
  );
};

export default Page;