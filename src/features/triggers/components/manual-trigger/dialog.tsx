"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ManualTriggerDialog = ({ open, onOpenChange }: Props) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manual Trigger</DialogTitle>
          <DialogDescription>
            Starts the workflow when you click the "Execute workflow" button in
            the editor.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-md border border-muted bg-muted/30 p-4 text-sm space-y-2">
          <p className="font-medium">No configuration needed</p>
          <p className="text-muted-foreground">
            This trigger has nothing to configure. It's mainly useful for
            testing a workflow before wiring it up to a real trigger (Google
            Form, Stripe webhook, etc.).
          </p>
          <p className="text-muted-foreground">
            Connect this node to any action node, save the workflow, then click{" "}
            <b>Execute workflow</b>.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};
