"use client";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useWorkflowsParams } from "./use-workflows-params";
import { fetchJson } from "@/lib/fetch-json";
import type { Workflow } from "@/generated/prisma";

type WorkflowsParams = {
  page: number;
  pageSize: number;
  search: string;
};

type WorkflowListItem = Workflow;

type WorkflowsPage = {
  items: WorkflowListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type WorkflowDetail = {
  id: string;
  name: string;
  nodes: Array<{
    id: string;
    type: string;
    position: { x: number; y: number };
    data: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle: string | null;
    targetHandle: string | null;
  }>;
};


const buildListUrl = (params: WorkflowsParams) => {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    search: params.search,
  });
  return `/api/workflows?${qs.toString()}`;
};

/** List workflows (paginated, searchable) */
export const useSuspenseWorkflows = () => {
  const [params] = useWorkflowsParams();
  return useSuspenseQuery({
    queryKey: ["workflows", params],
    queryFn: () => fetchJson<WorkflowsPage>(buildListUrl(params)),
  });
};

/** Create a new workflow */
export const useCreateWorkflow = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchJson<WorkflowListItem>("/api/workflows", { method: "POST" }),
    onSuccess: (data) => {
      toast.success(`Workflow "${data.name}" created`);
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to create workflow: ${error.message}`);
    },
  });
};

/** Delete a workflow */
export const useRemoveWorkflow = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string }) =>
      fetchJson<WorkflowListItem>(`/api/workflows/${vars.id}`, {
        method: "DELETE",
      }),
    onSuccess: (data) => {
      toast.success(`Workflow "${data.name}" removed`);
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
      queryClient.invalidateQueries({ queryKey: ["workflow", data.id] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove workflow: ${error.message}`);
    },
  });
};

/** Fetch a single workflow with nodes + edges */
export const useSuspenseWorkflow = (id: string) => {
  return useSuspenseQuery({
    queryKey: ["workflow", id],
    queryFn: () => fetchJson<WorkflowDetail>(`/api/workflows/${id}`),
  });
};

/** Rename a workflow */
export const useUpdateWorkflowName = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; name: string }) =>
      fetchJson<WorkflowListItem>(`/api/workflows/${vars.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: vars.name }),
      }),
    onSuccess: (data) => {
      toast.success(`Workflow "${data.name}" updated`);
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
      queryClient.invalidateQueries({ queryKey: ["workflow", data.id] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to update workflow: ${error.message}`);
    },
  });
};

/** Save nodes + edges for a workflow */
export const useUpdateWorkflow = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      nodes: Array<{
        id: string;
        type?: string | null;
        position: { x: number; y: number };
        data?: Record<string, unknown>;
      }>;
      edges: Array<{
        source: string;
        target: string;
        sourceHandle?: string | null;
        targetHandle?: string | null;
      }>;
    }) =>
      fetchJson<WorkflowListItem>(`/api/workflows/${vars.id}`, {
        method: "PATCH",
        body: JSON.stringify({ nodes: vars.nodes, edges: vars.edges }),
      }),
    onSuccess: (data) => {
      toast.success(`Workflow "${data.name}" saved`);
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
      queryClient.invalidateQueries({ queryKey: ["workflow", data.id] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to save workflow: ${error.message}`);
    },
  });
};

/** Trigger workflow execution via Inngest */
export const useExecuteWorkflow = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string }) =>
      fetchJson<WorkflowListItem & { eventId: string }>(`/api/workflows/${vars.id}/execute`, {
        method: "POST",
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["executions"] });
      toast.success(`Workflow "${data.name}" queued for execution`, {
        description: `Event ID: ${data.eventId}`,
        action: {
          label: "View runs",
          onClick: () => window.location.assign("/executions"),
        },
      });
    },
    onError: (error: Error) => {
      toast.error(`Failed to execute workflow: ${error.message}`);
    },
  });
};
