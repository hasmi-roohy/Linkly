import { CredentialView } from "@/features/credentials/components/credential";
import {
  CredentialsError,
  CredentialsLoading,
} from "@/features/credentials/components/credentials";
import { requireAuth } from "@/lib/auth-utils";
import { ClientOnly } from "@/components/client-only";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

interface PageProps {
  params: Promise<{ credentialId: string }>;
}

const Page = async ({ params }: PageProps) => {
  await requireAuth();
  const { credentialId } = await params;

  return (
    <ClientOnly fallback={<CredentialsLoading />}>
    <div className="p-4 md:px-10 md:py-6 h-full">
      <div className="mx-auto max-w-screen-md w-full flex flex-col gap-y-8 h-full">
        <ErrorBoundary fallback={<CredentialsError />}>
          <Suspense fallback={<CredentialsLoading />}>
            <CredentialView credentialId={credentialId} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
    </ClientOnly>
  );
};

export default Page;
