"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Download, FileSignature, FileText, FileUp, Mail, X } from "lucide-react";
import { toast } from "sonner";
import { Field, StatusDot } from "@/components/page";
import { ServiceReportForm, type ReportContext } from "@/components/service-report-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { compressImage } from "@/lib/compress-image";
import { deviceStatuses } from "@/lib/constants";
import { formatReportNo } from "@/lib/report-details";
import { formatBytes, isReportFileType, REPORT_UPLOAD_MAX_BYTES, REPORT_UPLOAD_MAX_FILES } from "@/lib/report-files";
import { cn, formatDateTime } from "@/lib/utils";
import type { DeviceStatus } from "@/types/service";

export type ReportSummary = {
  reportId: string;
  reportNo: string;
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
  method: "Digital" | "Upload" | "";
  files: { id: string; name: string; mimeType: string; size: number }[];
};

export type ReportMethods = { digital: boolean; upload: boolean };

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
  methods,
  context,
}: {
  ticketId: string;
  reportRequired: boolean;
  canAct: boolean;
  canResend: boolean;
  isClosed: boolean;
  engineerRemarks: string;
  report?: ReportSummary;
  institutionEmail: string;
  methods: ReportMethods;
  context: ReportContext;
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
    <ClosureActions
      ticketId={ticketId}
      reportRequired={reportRequired}
      engineerRemarks={engineerRemarks}
      institutionEmail={institutionEmail}
      methods={methods}
      context={context}
    />
  );
}

function ClosureActions({
  ticketId,
  reportRequired,
  engineerRemarks,
  institutionEmail,
  methods,
  context,
}: {
  ticketId: string;
  reportRequired: boolean;
  engineerRemarks: string;
  institutionEmail: string;
  methods: ReportMethods;
  context: ReportContext;
}) {
  const router = useRouter();
  const [savedRemarks, setSavedRemarks] = useState(engineerRemarks.trim());
  const [remarks, setRemarks] = useState(engineerRemarks.trim());
  const [busy, setBusy] = useState<"" | "remarks" | "close">("");
  const [mode, setMode] = useState<"" | "digital" | "upload">("");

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

  if (mode === "digital") {
    return <ServiceReportForm ticketId={ticketId} remarks={remarks} institutionEmail={institutionEmail} context={context} onCancel={() => setMode("")} />;
  }
  if (mode === "upload") {
    return <UploadReportForm ticketId={ticketId} remarks={remarks} institutionEmail={institutionEmail} onCancel={() => setMode("")} />;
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
            {methods.upload ? (
              <Button type="button" variant={methods.digital ? "secondary" : "default"} onClick={() => setMode("upload")} disabled={Boolean(busy)}>
                <FileUp />
                Upload report
              </Button>
            ) : null}
            {methods.digital ? (
              <Button type="button" onClick={() => setMode("digital")} disabled={Boolean(busy)}>
                <FileSignature />
                Create service report
              </Button>
            ) : null}
          </div>
        </div>
        <p className="text-xs text-fg-3">
          {reportRequired
            ? `Submitting the service report closes this ticket and emails it to the institution.${
                methods.digital && methods.upload ? " Fill it in the app, or upload photos or a PDF of the paper report." : ""
              }`
            : "A report is optional for this service type."}
        </p>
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
            <span className="font-medium text-fg-2">No. {formatReportNo(report.reportNo, report.reportId)}</span> · {formatDateTime(report.createdAt)}
          </p>
        </div>
        {report.method === "Upload" ? (
          <span className="shrink-0 rounded-md bg-raised px-2 py-1 text-xs text-fg-2">Uploaded</span>
        ) : (
          <Button asChild variant="secondary" size="sm">
            <a href={`/api/tickets/${ticketId}/report`} target="_blank" rel="noreferrer">
              <Download />
              PDF
            </a>
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-fg-3">Condition after service</dt>
            <dd className="mt-0.5 text-sm font-medium text-fg">{report.deviceStatus}</dd>
          </div>
          {report.method === "Upload" ? (
            <div>
              <dt className="text-xs text-fg-3">Engineer</dt>
              <dd className="mt-0.5 text-sm text-fg">{report.engineerName || "Not set"}</dd>
            </div>
          ) : (
            <div>
              <dt className="text-xs text-fg-3">Signed by</dt>
              <dd className="mt-0.5 text-sm text-fg">{[report.customerName, report.customerDesignation].filter(Boolean).join(", ")}</dd>
            </div>
          )}
          {report.workDone ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-fg-3">{report.method === "Upload" ? "Summary" : "Work done"}</dt>
              <dd className="mt-0.5 whitespace-pre-line text-sm leading-6 text-fg">{report.workDone}</dd>
            </div>
          ) : null}
          {report.partsReplaced ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-fg-3">Parts replaced</dt>
              <dd className="mt-0.5 text-sm text-fg">{report.partsReplaced}</dd>
            </div>
          ) : null}
        </dl>
        {report.method === "Upload" && report.files.length ? <UploadedFiles ticketId={ticketId} files={report.files} /> : null}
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

function UploadedFiles({ ticketId, files }: { ticketId: string; files: ReportSummary["files"] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Report files">
      {files.map((file) => {
        const href = `/api/tickets/${ticketId}/report/files/${file.id}`;
        const isImage = file.mimeType.startsWith("image/");
        return (
          <li key={file.id}>
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col overflow-hidden rounded-lg border border-line bg-raised transition-colors hover:border-brand"
            >
              {isImage ? (
                // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file; next/image would proxy it
                <img src={href} alt={file.name} loading="lazy" className="aspect-[3/4] w-full object-cover" />
              ) : (
                <span className="grid aspect-[3/4] w-full place-items-center text-fg-3">
                  <FileText className="size-8" strokeWidth={1.5} />
                </span>
              )}
              <span className="truncate border-t border-line bg-surface px-2 py-1.5 text-xs text-fg-2 group-hover:text-fg">
                {file.name} · {formatBytes(file.size)}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

type PickedFile = { id: string; file: File; preview: string };

function UploadReportForm({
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
  const cameraRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<PickedFile[]>([]);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | "">("");
  const [summary, setSummary] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const total = picked.reduce((sum, item) => sum + item.file.size, 0);

  // Release preview URLs when the form closes.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    previews.current = picked.map((item) => item.preview).filter(Boolean);
  }, [picked]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const incoming = Array.from(list);
    if (picked.length + incoming.length > REPORT_UPLOAD_MAX_FILES) {
      toast.error(`Add at most ${REPORT_UPLOAD_MAX_FILES} files`);
      return;
    }
    setPreparing(true);
    try {
      const prepared: PickedFile[] = [];
      for (const original of incoming) {
        const file = await compressImage(original);
        if (!isReportFileType(file.type)) {
          toast.error(`${original.name} is not a JPG, PNG, WebP or PDF file`);
          continue;
        }
        prepared.push({ id: `${Date.now()}-${Math.random()}`, file, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : "" });
      }
      setPicked((current) => [...current, ...prepared]);
    } finally {
      setPreparing(false);
      if (cameraRef.current) cameraRef.current.value = "";
      if (filesRef.current) filesRef.current.value = "";
    }
  }

  function remove(id: string) {
    setPicked((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return current.filter((entry) => entry.id !== id);
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!picked.length) return toast.error("Add a photo or PDF of the service report");
    if (!deviceStatus) return toast.error("Choose the condition after service");
    if (total > REPORT_UPLOAD_MAX_BYTES) return toast.error("The files are too large together. Keep them under 4 MB.");

    const body = new FormData();
    picked.forEach((item) => body.append("files", item.file, item.file.name));
    body.set("DeviceStatus", deviceStatus);
    body.set("WorkDone", summary.trim());
    body.set("EngineerRemarks", remarks.trim());

    setSubmitting(true);
    try {
      const response = await fetch(`/api/tickets/${ticketId}/report/upload`, { method: "POST", body });
      if (!response.ok) throw new Error(await readError(response, "Could not upload the report"));
      const data = (await response.json()) as { email: EmailResult; reportNo?: string };
      emailToast(data.email, `Report No. ${String(data.reportNo ?? "").padStart(5, "0")} uploaded and ticket closed`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the report");
      setSubmitting(false);
    }
  }

  const busy = preparing || submitting;

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Upload service report</CardTitle>
          <p className="mt-1 text-sm text-fg-3">
            {institutionEmail ? `The files will be emailed to ${institutionEmail}` : "This institution has no email, so the files will only be saved"}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onCancel} aria-label="Cancel" disabled={submitting}>
          <X />
        </Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-fg-2">Report photos or PDF</span>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="button" variant="secondary" onClick={() => cameraRef.current?.click()} disabled={busy}>
                <Camera />
                Take photo
              </Button>
              <Button type="button" variant="secondary" onClick={() => filesRef.current?.click()} disabled={busy}>
                <FileUp />
                Choose files
              </Button>
            </div>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              tabIndex={-1}
              aria-label="Take a photo of the report"
              onChange={(event) => addFiles(event.target.files)}
            />
            <input
              ref={filesRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              className="sr-only"
              tabIndex={-1}
              aria-label="Choose report files"
              onChange={(event) => addFiles(event.target.files)}
            />
            {picked.length ? (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {picked.map((item) => (
                  <li key={item.id} className="relative overflow-hidden rounded-lg border border-line bg-raised">
                    {item.preview ? (
                      // eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file
                      <img src={item.preview} alt={item.file.name} className="aspect-[3/4] w-full object-cover" />
                    ) : (
                      <span className="grid aspect-[3/4] w-full place-items-center text-fg-3">
                        <FileText className="size-7" strokeWidth={1.5} />
                      </span>
                    )}
                    <span className="block truncate border-t border-line bg-surface px-1.5 py-1 text-[11px] text-fg-2">{formatBytes(item.file.size)}</span>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      disabled={submitting}
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-surface/90 text-fg-2 shadow-sm hover:text-fg"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className={cn("text-xs", total > REPORT_UPLOAD_MAX_BYTES ? "text-negative" : "text-fg-3")}>
              {preparing
                ? "Preparing photos"
                : `${picked.length} of ${REPORT_UPLOAD_MAX_FILES} files · ${formatBytes(total)} of 4 MB. Photos are compressed before upload.`}
            </p>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-fg-2">Condition after service</legend>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-raised p-1 sm:grid-cols-4">
              {deviceStatuses.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setDeviceStatus(status)}
                  aria-pressed={deviceStatus === status}
                  className={cn(
                    "min-h-9 rounded-md px-2 py-1 text-sm transition-colors duration-150",
                    deviceStatus === status ? "bg-surface font-medium text-fg shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-brand/30" : "text-fg-2 hover:text-fg",
                  )}
                >
                  {status}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Summary" hint="Optional. A line about the work, shown on the ticket">
            <Textarea value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={2000} className="min-h-20" />
          </Field>
          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
              Cancel
            </Button>
            <Button disabled={busy || !picked.length}>
              <CheckCircle2 />
              {submitting ? "Uploading" : "Upload and close ticket"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
