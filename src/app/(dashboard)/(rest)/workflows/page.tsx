import {
  WorkflowsContainer,
  WorkflowsList,
  WorkflowsLoading,
  WorkflowsError,
} from "@/features/workflows/components/workflows";
import { requireAuth } from "@/lib/auth-utils";
import { ClientOnly } from "@/components/client-only";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

const Page = async () => {
  await requireAuth();

  return (
    <ClientOnly fallback={<WorkflowsLoading />}>
      <WorkflowsContainer>
      <ErrorBoundary fallback={<WorkflowsError />}>
        <Suspense fallback={<WorkflowsLoading />}>
          <WorkflowsList />
        </Suspense>
      </ErrorBoundary>
    </WorkflowsContainer>
    </ClientOnly>
  );
};

export default Page;
