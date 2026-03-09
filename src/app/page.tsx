"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/trpc/client";
import { LogoutButton } from "./logout";
import { Button } from "@/components/ui/button";
import { toast } from "sonner"; // ✅ added quotes

const Page = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { data } = useQuery(trpc.getWorkflows.queryOptions());

  const create = useMutation(trpc.createWorkflow.mutationOptions({
    onSuccess: () => {
      toast.success("job queued");
    },
  }));

  return (
    <div className="flex min-h-screen items-center justify-center flex-col gap-y-6">
      protected server components
      <div>{JSON.stringify(data, null, 2)}</div>
      <Button
        disabled={create.isPending}
        onClick={() => create.mutate({})}
      >
        Create Workflow
      </Button>
      <LogoutButton />
    </div>
  );
};

export default Page;