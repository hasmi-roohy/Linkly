"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useExecutionsParams } from "./use-executions-params";
import { fetchJson } from "@/lib/fetch-json";
import type { Execution, ExecutionStatus } from "@/generated/prisma";

type ExecutionsParams = {
  page: number;
  pageSize: number;
};

export type ExecutionListItem = Execution & {
  workflow: { id: string; name: string };
};

type ExecutionsPage = {
  items: ExecutionListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type { ExecutionStatus };

const buildListUrl = (params: ExecutionsParams) => {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  return `/api/executions?${qs.toString()}`;
};

/** List executions (paginated) */
export const useSuspenseExecutions = () => {
  const [params] = useExecutionsParams();
  return useSuspenseQuery({
    queryKey: ["executions", params],
    queryFn: () => fetchJson<ExecutionsPage>(buildListUrl(params)),
  });
};

/** Fetch a single execution */
export const useSuspenseExecution = (id: string) => {
  return useSuspenseQuery({
    queryKey: ["execution", id],
    queryFn: () => fetchJson<ExecutionListItem>(`/api/executions/${id}`),
  });
};
