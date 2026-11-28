"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, FileSignature, Mail, X } from "lucide-react";
import { toast } from "sonner";
import { Field, StatusDot } from "@/components/page";
import { SignaturePad } from "@/components/signature-pad";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deviceStatuses } from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/utils";
import type { DeviceStatus } from "@/types/service";

export type ReportSummary = {
  reportId: string;
  createdAt: string;
  deviceStatus: string;
  customerName: string;
  customerDesignation: string;
  engineerName: string;
  workDone: string;
  partsReplaced: string;
  emailStatus: string;
  emailTo: string;
  emailError: string;
};

type EmailResult = { status: "Sent" | "Failed" | "Skipped"; recipients?: string[]; error?: string };

function emailToast(email: EmailResult, success: string) {
  if (email.status === "Sent") toast.success(success, { description: `Report emailed to ${email.recipients?.join(", ")}` });
  else toast.warning(success, { description: `Email not sent: ${email.error ?? "unknown error"}` });
}

async function readError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  return data?.error || fallback;
}

export function TicketClosure({
  ticketId,
  reportRequired,
  canAct,
  canResend,
  isClosed,
  engineerRemarks,
  report,
  institutionEmail,
}: {
  ticketId: string;
  reportRequired: boolean;
  canAct: boolean;
  canResend: boolean;
  isClosed: boolean;
  engineerRemarks: string;
  report?: ReportSummary;
  institutionEmail: string;
}) {
  if (report) return <ReportCard ticketId={ticketId} report={report} canResend={canResend} />;
  if (isClosed) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Closure</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-fg-2">Closed without a service report.</p>
        </CardContent>
      </Card>
    );
  }
  if (!canAct) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Closure</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-fg-3">Waiting for the assigned engineer to {reportRequired ? "submit the service report" : "close this ticket"}.</p>
        </CardContent>
      </Card>
    );
  }
  return (
    <ClosureActions ticketId={ticketId} reportRequired={reportRequired} engineerRemarks={engineerRemarks} institutionEmail={institutionEmail} />
  );
}

function ClosureActions({
  ticketId,
  reportRequired,
  engineerRemarks,
  institutionEmail,
}: {
  ticketId: string;
  reportRequired: boolean;
  engineerRemarks: string;
  institutionEmail: string;
}) {
  const router = useRouter();
  const [savedRemarks, setSavedRemarks] = useState(engineerRemarks.trim());
  const [remarks, setRemarks] = useState(engineerRemarks.trim());
  const [busy, setBusy] = useState<"" | "remarks" | "close">("");
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    setSavedRemarks(engineerRemarks.trim());
  }, [engineerRemarks]);

  async function patch(body: Record<string, string>, kind: "remarks" | "close") {
    setBusy(kind);
    try {
      const response = await fetch(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(await readError(response, "Could not save"));
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function saveRemarks() {
    const value = remarks.trim().slice(0, 1000);
    if (!value) return toast.error("Write the remarks first");
    if (await patch({ EngineerRemarks: value }, "remarks")) {
      setSavedRemarks(value);
      toast.success("Remarks saved");
      router.refresh();
    }
  }

  async function closeWithoutReport() {
    const value = remarks.trim().slice(0, 1000);
    if (!value) return toast.error("Add remarks before closing");
    if (await patch({ TicketStatus: "Closed", EngineerRemarks: value }, "close")) {
      toast.success("Ticket closed");
      router.refresh();
    }
  }

  if (formOpen) {
    return <ServiceReportForm ticketId={ticketId} remarks={remarks} institutionEmail={institutionEmail} onCancel={() => setFormOpen(false)} />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Remarks and closure</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Textarea
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          placeholder="Findings, pending reason or notes for the team"
          maxLength={1000}
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="ghost" onClick={saveRemarks} disabled={Boolean(busy) || remarks.trim() === savedRemarks}>
            {busy === "remarks" ? "Saving" : "Save remarks"}
          </Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            {!reportRequired ? (
              <Button type="button" variant="secondary" onClick={closeWithoutReport} disabled={Boolean(busy)}>
                <CheckCircle2 />
                {busy === "close" ? "Closing" : "Close without report"}
              </Button>
            ) : null}
            <Button type="button" onClick={() => setFormOpen(true)} disabled={Boolean(busy)}>
              <FileSignature />
              Create service report
            </Button>
          </div>
        </div>
        <p className="text-xs text-fg-3">
          {reportRequired
            ? "Submitting the service report closes this ticket and emails the PDF to the institution."
            : "A report is optional for this service type."}
        </p>
      </CardContent>
    </Card>
  );
}

function ServiceReportForm({
  ticketId,
  remarks,
  institutionEmail,
  onCancel,
}: {
  ticketId: string;
  remarks: string;
  institutionEmail: string;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [signature, setSignature] = useState<string | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | "">("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!deviceStatus) return toast.error("Choose the device status");
    if (!signature) return toast.error("Ask the customer to sign");

    setSubmitting(true);
    try {
      const response = await fetch(`/api/tickets/${ticketId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          WorkDone: form.get("WorkDone"),
          PartsReplaced: form.get("PartsReplaced"),
          DeviceStatus: deviceStatus,
          CustomerName: form.get("CustomerName"),
          CustomerDesignation: form.get("CustomerDesignation"),
          CustomerSignature: signature,
          EngineerRemarks: remarks.trim(),
        }),
      });
      if (!response.ok) throw new Error(await readError(response, "Could not create the report"));
      const data = (await response.json()) as { email: EmailResult };
      emailToast(data.email, "Report saved and ticket closed");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the report");
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Service report</CardTitle>
          <p className="mt-1 text-sm text-fg-3">{institutionEmail ? `Will be emailed to ${institutionEmail}` : "This institution has no email, so the report will only be saved"}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onCancel} aria-label="Cancel" disabled={submitting}>
          <X />
        </Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Work done">
            <Textarea name="WorkDone" required minLength={3} maxLength={2000} placeholder="What was checked, repaired or calibrated" />
          </Field>
          <Field label="Parts replaced" hint="Leave blank if none">
            <Input name="PartsReplaced" maxLength={500} />
          </Field>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-fg-2">Device status after service</legend>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-raised p-1">
              {deviceStatuses.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setDeviceStatus(status)}
                  aria-pressed={deviceStatus === status}
                  className={cn(
                    "h-9 rounded-md px-2 text-sm transition-colors duration-150",
                    deviceStatus === status ? "bg-surface font-medium text-fg shadow-[0_1px_2px_rgb(0_0_0/0.06)]" : "text-fg-2 hover:text-fg",
                  )}
                >
                  {status}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer name">
              <Input name="CustomerName" required maxLength={120} autoComplete="off" />
            </Field>
            <Field label="Designation">
              <Input name="CustomerDesignation" maxLength={120} autoComplete="off" />
            </Field>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-fg-2">Customer signature</span>
            <SignaturePad onChange={setSignature} disabled={submitting} />
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
              Cancel
            </Button>
            <Button disabled={submitting}>
              <CheckCircle2 />
              {submitting ? "Submitting" : "Submit and close ticket"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ReportCard({ ticketId, report, canResend }: { ticketId: string; report: ReportSummary; canResend: boolean }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);

  async function resend() {
    setSending(true);
    try {
      const response = await fetch(`/api/tickets/${ticketId}/report/email`, { method: "POST" });
      const data = (await response.json().catch(() => null)) as { email?: EmailResult; error?: string } | null;
      if (data?.email) emailToast(data.email, data.email.status === "Sent" ? "Email sent" : "Email not sent");
      else toast.error(data?.error ?? "Could not send");
      router.refresh();
    } finally {
      setSending(false);
    }
  }

  const emailTone = report.emailStatus === "Sent" ? "green" : report.emailStatus === "Failed" ? "red" : "grey";
  const emailLabel =
    report.emailStatus === "Sent" ? `Emailed to ${report.emailTo}` : report.emailStatus === "Failed" ? "Email failed" : "Not emailed";

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>Service report</CardTitle>
          <p className="mt-1 text-xs text-fg-3">
            <span className="font-mono">{report.reportId}</span> · {formatDateTime(report.createdAt)}
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <a href={`/api/tickets/${ticketId}/report`} target="_blank" rel="noreferrer">
            <Download />
            PDF
          </a>
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-fg-3">Device status</dt>
            <dd className="mt-0.5 text-sm font-medium text-fg">{report.deviceStatus}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-3">Signed by</dt>
            <dd className="mt-0.5 text-sm text-fg">{[report.customerName, report.customerDesignation].filter(Boolean).join(", ")}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-fg-3">Work done</dt>
            <dd className="mt-0.5 whitespace-pre-line text-sm leading-6 text-fg">{report.workDone}</dd>
          </div>
          {report.partsReplaced ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-fg-3">Parts replaced</dt>
              <dd className="mt-0.5 text-sm text-fg">{report.partsReplaced}</dd>
            </div>
          ) : null}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <div className="min-w-0">
            <StatusDot tone={emailTone}>{emailLabel}</StatusDot>
            {report.emailStatus !== "Sent" && report.emailError ? <p className="mt-1 text-xs text-fg-3">{report.emailError}</p> : null}
          </div>
          {canResend ? (
            <Button type="button" variant="ghost" size="sm" onClick={resend} disabled={sending}>
              <Mail />
              {sending ? "Sending" : report.emailStatus === "Sent" ? "Send again" : "Send email"}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
