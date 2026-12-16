"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const StripeTriggerDialog = ({ open, onOpenChange }: Props) => {
  const params = useParams();
  const workflowId = params.workflowId as string;

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const webhookUrl = `${baseUrl}/api/webhooks/stripe?workflowId=${workflowId}`;

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast.success("Webhook URL copied to clipboard");
    } catch {
      toast.error("Failed to copy URL");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Stripe Trigger</DialogTitle>
          <DialogDescription>
            Starts the workflow whenever a configured Stripe event fires.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Webhook URL */}
          <div className="space-y-2">
            <Label htmlFor="webhook-url">Webhook URL</Label>
            <div className="flex gap-2">
              <Input
                id="webhook-url"
                value={webhookUrl}
                readOnly
                className="font-mono text-xs"
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={copyToClipboard}
              >
                <CopyIcon className="size-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Your webhook URL is unique per workflow. If you're testing
              locally, expose this URL via <b>ngrok</b> first — Stripe can't
              reach <code className="text-xs">localhost</code>.
            </p>
          </div>

          {/* Setup steps */}
          <div className="rounded-md border border-muted bg-muted/30 p-4 text-sm space-y-2">
            <p className="font-medium">Setup instructions</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>
                Open your{" "}
                <a
                  href="https://dashboard.stripe.com/webhooks"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Stripe Dashboard → Webhooks
                </a>
                .
              </li>
              <li>
                Click <b>Add destination</b> (or <b>Add endpoint</b>).
              </li>
              <li>Paste the webhook URL above into the endpoint URL field.</li>
              <li>
                Select the events you want to listen for (e.g.{" "}
                <code className="text-xs">payment_intent.succeeded</code>).
              </li>
              <li>Save the endpoint, then reveal its signing secret (starts with <code className="text-xs">whsec_</code>).</li>
              <li>Set <code className="text-xs">STRIPE_WEBHOOK_SECRET</code> in Linkly\u0027s server environment to that exact signing secret, then restart the server. One shared secret is currently supported for this installation.</li>
            </ol>
          </div>

          {/* Variable reference */}
          <div className="rounded-md border border-muted bg-muted/30 p-4 space-y-2">
            <p className="font-medium text-sm">Available variables</p>
            <p className="text-xs text-muted-foreground">
              Every Stripe event provides these fields. The{" "}
              <code className="text-xs">.raw</code> object contains the
              event-specific payload (e.g. a PaymentIntent, Customer, etc.).
            </p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{stripe.eventType}}"}
                </code>{" "}
                — e.g. <code className="text-xs">payment_intent.succeeded</code>
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{stripe.eventId}}"}
                </code>{" "}
                — the Stripe event ID
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{stripe.livemode}}"}
                </code>{" "}
                — <code className="text-xs">true</code> if this is a live event
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{stripe.raw.amount}}"}
                </code>{" "}
                — payment amount (only for payment events)
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{stripe.raw.currency}}"}
                </code>{" "}
                — currency code (only for payment events)
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{json stripe}}"}
                </code>{" "}
                — full event data as JSON (helpful for debugging)
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
