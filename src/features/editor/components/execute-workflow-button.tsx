import { Button } from "@/components/ui/button";
import { useExecuteWorkflow } from "@/features/workflows/hooks/use-workflows";
import { FlaskConicalIcon } from "lucide-react";
import { useAtomValue } from "jotai";
import { editorAtom } from "../store/atoms";
import { useUpdateWorkflow } from "@/features/workflows/hooks/use-workflows";

export const ExecuteWorkflowButton = ({
  workflowId,
}: {
  workflowId: string;
}) => {
  const executeWorkflow = useExecuteWorkflow();
  const saveWorkflow = useUpdateWorkflow();
  const editor = useAtomValue(editorAtom);

  const handleExecute = async () => {
    if (!editor) return;

    try {
      // The Inngest worker reads persisted nodes/edges from the database.
      // Save the current editor state before publishing the execution event.
      await saveWorkflow.mutateAsync({
        id: workflowId,
        nodes: editor.getNodes(),
        edges: editor.getEdges(),
      });
      await executeWorkflow.mutateAsync({ id: workflowId });
    } catch {
      // Both mutations display their own error messages.
    }
  };

  return (
    <Button size="lg" onClick={handleExecute} disabled={executeWorkflow.isPending || saveWorkflow.isPending || !editor}>
      <FlaskConicalIcon className="size-4" />
      Execute workflow
    </Button>
  );
};
