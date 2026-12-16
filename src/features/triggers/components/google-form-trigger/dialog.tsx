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
import { CopyIcon, AlertTriangleIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { generateGoogleFormScript } from "./utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const GoogleFormTriggerDialog = ({ open, onOpenChange }: Props) => {
  const params = useParams();
  const workflowId = params.workflowId as string;
  const [webhookSecret, setWebhookSecret] = useState("");

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const webhookUrl = `${baseUrl}/api/webhooks/google-form?workflowId=${workflowId}`;
  const isLocalhost = /localhost|127\.0\.0\.1/.test(baseUrl);

  const copyToClipboard = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied to clipboard`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Google Form Trigger</DialogTitle>
          <DialogDescription>
            Starts the workflow whenever someone submits the linked Google Form.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="google-form-secret">Webhook secret</Label>
            <Input
              id="google-form-secret"
              type="password"
              autoComplete="off"
              placeholder="Paste the GOOGLE_FORM_WEBHOOK_SECRET from your .env"
              value={webhookSecret}
              onChange={(event) => setWebhookSecret(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Set GOOGLE_FORM_WEBHOOK_SECRET to a long random value in the Linkly server environment.
              Enter that same value here before copying the Apps Script. Treat the script as a secret.
              This field is not stored in your browser or database.
            </p>
          </div>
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
                onClick={() => copyToClipboard(webhookUrl, "Webhook URL")}
              >
                <CopyIcon className="size-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Your webhook URL is unique per workflow. Keep it private — anyone
              with this URL can trigger this workflow.
            </p>
          </div>

          {/* Localhost warning */}
          {isLocalhost && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm space-y-2 text-amber-900">
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangleIcon className="size-4" />
                Your webhook URL points to <code className="text-xs">localhost</code>
              </div>
              <p>
                Google Apps Script runs on Google's servers and cannot reach
                your computer at <code className="text-xs">localhost</code>. To
                test locally:
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Run <code className="text-xs">ngrok http 3000</code> in a
                  terminal.
                </li>
                <li>
                  Copy the <code className="text-xs">https://...ngrok-free.app</code>{" "}
                  URL it gives you.
                </li>
                <li>
                  Set it as <code className="text-xs">NEXT_PUBLIC_APP_URL</code>{" "}
                  in your <code className="text-xs">.env</code> file, then
                  restart <code className="text-xs">npm run dev</code>.
                </li>
                <li>Come back here — the webhook URL will now use that host.</li>
              </ol>
              <p>
                Or deploy Linkly (e.g. to Vercel) and set{" "}
                <code className="text-xs">NEXT_PUBLIC_APP_URL</code> to the
                deployed domain.
              </p>
            </div>
          )}

          {/* Setup steps */}
          <div className="rounded-md border border-muted bg-muted/30 p-4 text-sm space-y-2">
            <p className="font-medium">Setup instructions</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Open your Google Form.</li>
              <li>
                Click the three-dot menu (top right) → <b>Script editor</b>.
                (This binds the script to the Form — recommended.)
              </li>
              <li>
                Delete any default code in{" "}
                <code className="text-xs">Code.gs</code> and paste the Apps
                Script below. Your webhook URL is already filled in.
              </li>
              <li>
                Save (disk icon), then click the <b>clock icon</b> (Triggers)
                in the left sidebar.
              </li>
              <li>
                Click <b>Add Trigger</b> → choose function{" "}
                <code className="text-xs">onFormSubmit</code>, event source{" "}
                <b>From form</b>, event type <b>On form submit</b> → Save.
              </li>
              <li>Google will prompt you to authorize the script — approve it.</li>
            </ol>
            <p className="text-xs pt-2">
              <b>⚠ Do not click "Run" in the Apps Script editor</b> — that runs
              the function with no event data and throws an error. Only a real
              form submission will fire it correctly.
            </p>
            <p className="text-xs">
              <b>Sheet-bound scripts also work.</b> If you open the script from
              the linked responses Spreadsheet, pick event source{" "}
              <b>From spreadsheet</b> instead. The script below handles both
              shapes automatically.
            </p>
          </div>

          {/* Copy script button */}
          <div className="rounded-md border border-muted bg-muted/30 p-4 space-y-2">
            <p className="font-medium text-sm">Apps Script</p>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!webhookSecret.trim()}
              onClick={() =>
                copyToClipboard(
                  generateGoogleFormScript(webhookUrl, webhookSecret),
                  "Apps Script",
                )
              }
            >
              <CopyIcon className="size-4 mr-2" />
              Copy Apps Script (with your webhook URL)
            </Button>
          </div>

          {/* Variable reference */}
          <div className="rounded-md border border-muted bg-muted/30 p-4 space-y-2">
            <p className="font-medium text-sm">Available variables</p>
            <p className="text-xs text-muted-foreground">
              Use these in any downstream node (Handlebars syntax):
            </p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{googleForm.respondentEmail}}"}
                </code>{" "}
                — respondent's email (if collected)
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{googleForm.formTitle}}"}
                </code>{" "}
                — form / spreadsheet title
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{googleForm.responses.[Question text]}}"}
                </code>{" "}
                — specific answer (use the exact question text)
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{json googleForm.responses}}"}
                </code>{" "}
                — all answers as a JSON object
              </li>
              <li>
                <code className="bg-background px-1.5 py-0.5 rounded text-xs">
                  {"{{googleForm.timestamp}}"}
                </code>{" "}
                — submission timestamp
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
