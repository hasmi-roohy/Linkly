"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useCredentialsParams } from "./use-credentials-params";
import { fetchJson } from "@/lib/fetch-json";
import type { Credential as PrismaCredential } from "@/generated/prisma";
import { CredentialType } from "@/generated/prisma";

type CredentialsParams = {
  page: number;
  pageSize: number;
  search: string;
};

export type Credential = Omit<PrismaCredential, "value">;

type CredentialsPage = {
  items: Credential[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const buildListUrl = (params: CredentialsParams) => {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    search: params.search,
  });
  return `/api/credentials?${qs.toString()}`;
};

/** List credentials (paginated) */
export const useSuspenseCredentials = () => {
  const [params] = useCredentialsParams();
  return useSuspenseQuery({
    queryKey: ["credentials", params],
    queryFn: () => fetchJson<CredentialsPage>(buildListUrl(params)),
  });
};

/** Create a new credential */
export const useCreateCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { name: string; type: CredentialType; value: string }) =>
      fetchJson<Credential>("/api/credentials", {
        method: "POST",
        body: JSON.stringify(vars),
      }),
    onSuccess: (data) => {
      toast.success(`Credential "${data.name}" created`);
      queryClient.invalidateQueries({ queryKey: ["credentials"] });
      queryClient.invalidateQueries({ queryKey: ["credentials-by-type"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to create credential: ${error.message}`);
    },
  });
};

/** Delete a credential */
export const useRemoveCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string }) =>
      fetchJson<Credential>(`/api/credentials/${vars.id}`, { method: "DELETE" }),
    onSuccess: (data) => {
      toast.success(`Credential "${data.name}" removed`);
      queryClient.invalidateQueries({ queryKey: ["credentials"] });
      queryClient.invalidateQueries({ queryKey: ["credential", data.id] });
      queryClient.invalidateQueries({ queryKey: ["credentials-by-type"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove credential: ${error.message}`);
    },
  });
};

/** Fetch a single credential */
export const useSuspenseCredential = (id: string) => {
  return useSuspenseQuery({
    queryKey: ["credential", id],
    queryFn: () => fetchJson<Credential>(`/api/credentials/${id}`),
  });
};

/** Update a credential */
export const useUpdateCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      name: string;
      type: CredentialType;
      value?: string;
    }) =>
      fetchJson<Credential>(`/api/credentials/${vars.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: vars.name,
          type: vars.type,
          value: vars.value,
        }),
      }),
    onSuccess: (data) => {
      toast.success(`Credential "${data.name}" saved`);
      queryClient.invalidateQueries({ queryKey: ["credentials"] });
      queryClient.invalidateQueries({ queryKey: ["credential", data.id] });
      queryClient.invalidateQueries({ queryKey: ["credentials-by-type"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to save credential: ${error.message}`);
    },
  });
};

/** Fetch credentials filtered by type (used in AI node dialogs) */
export const useCredentialsByType = (type: CredentialType) => {
  return useQuery({
    queryKey: ["credentials-by-type", type],
    queryFn: () =>
      fetchJson<Credential[]>(`/api/credentials?type=${type}`),
  });
};
