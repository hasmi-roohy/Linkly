import {
  CredentialsContainer,
  CredentialsError,
  CredentialsList,
  CredentialsLoading,
} from "@/features/credentials/components/credentials";
import { requireAuth } from "@/lib/auth-utils";
import { ClientOnly } from "@/components/client-only";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

const Page = async () => {
  await requireAuth();

  return (
    <ClientOnly fallback={<CredentialsLoading />}>
      <CredentialsContainer>
      <ErrorBoundary fallback={<CredentialsError />}>
        <Suspense fallback={<CredentialsLoading />}>
          <CredentialsList />
        </Suspense>
      </ErrorBoundary>
    </CredentialsContainer>
    </ClientOnly>
  );
};

export default Page;
