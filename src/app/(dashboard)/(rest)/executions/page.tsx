import {
  ExecutionsContainer,
  ExecutionsError,
  ExecutionsList,
  ExecutionsLoading,
} from "@/features/executions/components/executions";
import { requireAuth } from "@/lib/auth-utils";
import { ClientOnly } from "@/components/client-only";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

const Page = async () => {
  await requireAuth();

  return (
    <ClientOnly fallback={<ExecutionsLoading />}>
      <ExecutionsContainer>
      <ErrorBoundary fallback={<ExecutionsError />}>
        <Suspense fallback={<ExecutionsLoading />}>
          <ExecutionsList />
        </Suspense>
      </ErrorBoundary>
    </ExecutionsContainer>
    </ClientOnly>
  );
};

export default Page;
