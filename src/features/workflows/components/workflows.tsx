"use client";

import { formatDistanceToNow } from "date-fns";
import {
  EmptyView,
  EntityContainer,
  EntityHeader,
  EntityItem,
  EntityList,
  EntityPagination,
  EntitySearch,
  ErrorView,
  LoadingView,
} from "@/components/entity-components";
import {
  useCreateWorkflow,
  useRemoveWorkflow,
  useSuspenseWorkflows,
  useUpdateWorkflowName,
} from "../hooks/use-workflows";
import { useRouter } from "next/navigation";
import { useWorkflowsParams } from "../hooks/use-workflows-params";
import { useEntitySearch } from "@/hooks/use-entity-search";
import type { Workflow } from "@/generated/prisma";
import { WorkflowIcon } from "lucide-react";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Input } from "@/components/ui/input";

export const WorkflowsSearch = () => {
  const [params, setParams] = useWorkflowsParams();
  const { searchValue, onSearchChange } = useEntitySearch({
    params,
    setParams,
  });

  return (
    <EntitySearch
      value={searchValue}
      onChange={onSearchChange}
      placeholder="Search workflows"
    />
  );
};

export const WorkflowsList = () => {
  const workflows = useSuspenseWorkflows();

  return (
    <EntityList
      items={workflows.data.items}
      getKey={(workflow) => workflow.id}
      renderItem={(workflow) => <WorkflowItem data={workflow} />}
      emptyView={<WorkflowsEmpty />}
    />
  );
};

export const WorkflowsHeader = ({ disabled }: { disabled?: boolean }) => {
  const router = useRouter();
  const createWorkflow = useCreateWorkflow();

  const handleCreate = () => {
    createWorkflow.mutate(undefined, {
      onSuccess: (data) => {
        router.push(`/workflows/${data.id}`);
      },
    });
  };

  return (
    <EntityHeader
      title="Workflows"
      description="Create and manage your workflows"
      onNew={handleCreate}
      newButtonLabel="New workflow"
      disabled={disabled}
      isCreating={createWorkflow.isPending}
    />
  );
};

export const WorkflowsPagination = () => {
  const workflows = useSuspenseWorkflows();
  const [params, setParams] = useWorkflowsParams();

  return (
    <EntityPagination
      disabled={workflows.isFetching}
      totalPages={workflows.data.totalPages}
      page={workflows.data.page}
      onPageChange={(page) => setParams({ ...params, page })}
    />
  );
};

export const WorkflowsContainer = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  return (
    <EntityContainer
      header={<WorkflowsHeader />}
      search={<WorkflowsSearch />}
      pagination={<WorkflowsPagination />}
    >
      {children}
    </EntityContainer>
  );
};

export const WorkflowsLoading = () => {
  return <LoadingView message="Loading workflows..." />;
};

export const WorkflowsError = () => {
  return <ErrorView message="Error loading workflows" />;
};

export const WorkflowsEmpty = () => {
  const router = useRouter();
  const createWorkflow = useCreateWorkflow();

  const handleCreate = () => {
    createWorkflow.mutate(undefined, {
      onSuccess: (data) => {
        router.push(`/workflows/${data.id}`);
      },
    });
  };

  return (
    <EmptyView
      onNew={handleCreate}
      message="You haven't created any workflows yet. Get started by creating your first workflow"
    />
  );
};

/** Imperative handle exposed by InlineNameEditor so the dropdown can start editing. */
export interface InlineNameEditorHandle {
  startEditing: () => void;
}

interface InlineNameEditorProps {
  workflow: Workflow;
}

/**
 * Displays a workflow's name. Clicking the three-dot menu → Rename calls
 * `startEditing()` via the exposed ref, which swaps the label for an input.
 * Enter to save, Escape to cancel, blur to save.
 */
const InlineNameEditor = forwardRef<
  InlineNameEditorHandle,
  InlineNameEditorProps
>(({ workflow }, ref) => {
  const updateName = useUpdateWorkflowName();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(workflow.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    startEditing: () => setIsEditing(true),
  }));

  // Keep local state in sync when the workflow name changes externally
  useEffect(() => {
    setName(workflow.name);
  }, [workflow.name]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commit = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === workflow.name) {
      setName(workflow.name);
      setIsEditing(false);
      return;
    }
    try {
      await updateName.mutateAsync({ id: workflow.id, name: trimmed });
    } catch {
      setName(workflow.name);
    } finally {
      setIsEditing(false);
    }
  };

  const cancel = () => {
    setName(workflow.name);
    setIsEditing(false);
  };

  const stopClickFromBubbling = (e: React.MouseEvent) => {
    // The parent card is a <Link>; don't navigate when interacting with the input.
    e.preventDefault();
    e.stopPropagation();
  };

  if (isEditing) {
    return (
      <Input
        ref={inputRef}
        value={name}
        disabled={updateName.isPending}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onClick={stopClickFromBubbling}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
        className="h-7 px-2 text-base font-medium"
      />
    );
  }

  return <span className="truncate">{workflow.name}</span>;
});
InlineNameEditor.displayName = "InlineNameEditor";

export const WorkflowItem = ({ data }: { data: Workflow }) => {
  const removeWorkflow = useRemoveWorkflow();
  const editorRef = useRef<InlineNameEditorHandle>(null);

  const handleRemove = () => {
    removeWorkflow.mutate({ id: data.id });
  };

  const handleRename = () => {
    editorRef.current?.startEditing();
  };

  return (
    <EntityItem
      href={`/workflows/${data.id}`}
      title={<InlineNameEditor ref={editorRef} workflow={data} />}
      subtitle={
        <>
          Updated {formatDistanceToNow(data.updatedAt, { addSuffix: true })}{" "}
          &bull; Created{" "}
          {formatDistanceToNow(data.createdAt, { addSuffix: true })}
        </>
      }
      image={
        <div className="size-8 flex items-center justify-center">
          <WorkflowIcon className="size-5 text-muted-foreground" />
        </div>
      }
      onRename={handleRename}
      onRemove={handleRemove}
      isRemoving={removeWorkflow.isPending}
    />
  );
};
