"use client";

import { useEffect, useState, Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Editor, EditorError, EditorLoading } from "./editor";
import { EditorHeader } from "./editor-header";

/**
 * Workflow queries use browser-relative API URLs. Keep these components
 * unmounted during server rendering so their fetches run in the browser.
 * The route itself still performs requireAuth() on the server.
 */
export function EditorClient({ workflowId }: { workflowId: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return <EditorLoading />;

  return (
    <ErrorBoundary fallback={<EditorError />}>
      <Suspense fallback={<EditorLoading />}>
        <EditorHeader workflowId={workflowId} />
        <main className="flex-1">
          <Editor workflowId={workflowId} />
        </main>
      </Suspense>
    </ErrorBoundary>
  );
}
