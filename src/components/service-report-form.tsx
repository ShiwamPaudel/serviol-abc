"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/page";
import { SignaturePad } from "@/components/signature-pad";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deviceStatuses } from "@/lib/constants";
import {
  accessoryOptions,
  emptyReportDetails,
  formatAmount,
  passFailOptions,
  powerSupplyOptions,
  REPORT_MAX_PARTS,
  reportTotals,
  sanitizeReportDetails,
  type ReportPart,
  type ServiceReportDetails,
  yesNoOptions,
} from "@/lib/report-details";
import { cn } from "@/lib/utils";
import type { DeviceStatus } from "@/types/service";

/** What the ticket already knows; shown read-only at the top of the form and printed on the report. */
export type ReportContext = {
  institution: string;
  address: string;
  contact: string;
  department: string;
  device: string;
  serial: string;
  coverage: string;
  coverageUntil: string;
  serviceType: string;
  callDate: string;
  problem: string;
  engineerName: string;
};

type EmailResult = { status: "Sent" | "Failed" | "Skipped"; recipients?: string[]; error?: string };

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-3 border-t border-line pt-4", className)}>
      <h3 className="text-xs font-medium uppercase tracking-wide text-brand">{title}</h3>
      {children}
    </section>
  );
}

const segmentColumns: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

/** Pick one of a few options; picking the selected option again clears it (these checks are optional). */
function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  required,
  columns,
}: {
  label: string;
  options: readonly T[];
  value: T | "";
  onChange: (value: T | "") => void;
  required?: boolean;
  columns?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-fg-2">{label}</legend>
      <div className={cn("grid gap-1 rounded-lg bg-raised p-1", columns ?? segmentColumns[options.length] ?? "grid-cols-3")}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(value === option && !required ? "" : option)}
            aria-pressed={value === option}
            className={cn(
              "min-h-9 rounded-md px-2 py-1 text-sm transition-colors duration-150",
              value === option ? "bg-surface font-medium text-fg shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-brand/30" : "text-fg-2 hover:text-fg",
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Known({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-fg-3">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-fg">{value || "-"}</dd>
    </div>
  );
}

export function ServiceReportForm({
  ticketId,
  remarks,
  institutionEmail,
  context,
  onCancel,
}: {
  ticketId: string;
  remarks: string;
  institutionEmail: string;
  context: ReportContext;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [details, setDetails] = useState<ServiceReportDetails>(emptyReportDetails);
  const [parts, setParts] = useState<ReportPart[]>([{ name: "", challanNo: "", cost: "" }]);
  const [workDone, setWorkDone] = useState("");
  const [condition, setCondition] = useState<DeviceStatus | "">("");
  const [engineerRemarks, setEngineerRemarks] = useState(remarks);
  const [customerName, setCustomerName] = useState("");
  const [customerDesignation, setCustomerDesignation] = useState("");
  const [engineerSignature, setEngineerSignature] = useState<string | null>(null);
  const [customerSignature, setCustomerSignature] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof ServiceReportDetails>(key: K, value: ServiceReportDetails[K]) => setDetails((current) => ({ ...current, [key]: value }));
  const cleanParts = sanitizeReportDetails({ parts }).parts;
  const totals = reportTotals({ ...details, parts: cleanParts });

  function updatePart(index: number, patch: Partial<ReportPart>) {
    setParts((current) => current.map((part, partIndex) => (partIndex === index ? { ...part, ...patch } : part)));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (workDone.trim().length < 3) return toast.error("Describe the action taken");
    if (!condition) return toast.error("Choose the condition after service");
    if (condition === "Others" && !details.conditionOther.trim()) return toast.error("Describe the condition after service");
    if (!engineerSignature) return toast.error("Sign as the technical person");
    if (!customerName.trim()) return toast.error("Enter the customer's name");
    if (!customerSignature) return toast.error("Ask the customer to sign");

    setSubmitting(true);
    try {
      const response = await fetch(`/api/tickets/${ticketId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          WorkDone: workDone,
          DeviceStatus: condition,
          CustomerName: customerName,
          CustomerDesignation: customerDesignation,
          CustomerSignature: customerSignature,
          EngineerSignature: engineerSignature,
          EngineerRemarks: engineerRemarks.trim(),
          Details: { ...details, parts: cleanParts },
        }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string; reportNo?: string; email?: EmailResult } | null;
      if (!response.ok || !data?.email) throw new Error(data?.error || "Could not create the report");
      const title = `Report No. ${String(data.reportNo ?? "").padStart(5, "0")} saved and ticket closed`;
      if (data.email.status === "Sent") toast.success(title, { description: `Emailed to ${data.email.recipients?.join(", ")}` });
      else toast.warning(title, { description: `Email not sent: ${data.email.error ?? "unknown error"}` });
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
          <dl className="grid gap-3 rounded-lg bg-raised p-3 sm:grid-cols-3">
            <Known label="Institution" value={context.institution} />
            <Known label="Contact" value={context.contact} />
            <Known label="Department" value={context.department} />
            <Known label="Instrument" value={context.device} />
            <Known label="Serial number" value={context.serial} />
            <Known label="Coverage" value={[context.coverage, context.coverageUntil && `until ${context.coverageUntil}`].filter(Boolean).join(" ")} />
            <Known label="Nature of visit" value={context.serviceType} />
            <Known label="Call date" value={context.callDate} />
            <Known label="Technical person" value={context.engineerName} />
          </dl>

          <Section title="Instrument and visit">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Software version" hint="Optional">
                <Input value={details.softwareVersion} onChange={(event) => set("softwareVersion", event.target.value)} maxLength={60} />
              </Field>
              <Field label="Working hours / days" hint="Optional">
                <Input value={details.workingHours} onChange={(event) => set("workingHours", event.target.value)} maxLength={60} placeholder="e.g. 3 hours" />
              </Field>
            </div>
          </Section>

          <Section title="Pre-service check">
            <div className="grid gap-4 sm:grid-cols-2">
              <Segmented label="Accessories supplied" options={accessoryOptions} value={details.accessories} onChange={(value) => set("accessories", value)} />
              <Segmented label="Power supply" options={powerSupplyOptions} value={details.powerSupply} onChange={(value) => set("powerSupply", value)} />
              <Segmented label="Earthing" options={yesNoOptions} value={details.earthing} onChange={(value) => set("earthing", value)} />
              <Field label="Earthing voltage (V)" hint="Optional">
                <Input value={details.earthingVoltage} onChange={(event) => set("earthingVoltage", event.target.value)} maxLength={20} inputMode="decimal" />
              </Field>
            </div>
          </Section>

          <Section title="Critical care">
            <label className="flex items-center gap-2 text-sm text-fg">
              <input type="checkbox" checked={details.criticalCare} onChange={(event) => set("criticalCare", event.target.checked)} className="size-4 accent-[var(--color-brand)]" />
              This is a critical care device
            </label>
            {details.criticalCare ? (
              <div className="grid gap-4 rounded-lg bg-raised/60 p-3 sm:grid-cols-2">
                <Segmented label="Device check" options={passFailOptions} value={details.deviceCheck} onChange={(value) => set("deviceCheck", value)} />
                <Segmented label="Device calibration" options={passFailOptions} value={details.calibration} onChange={(value) => set("calibration", value)} />
                <Field label="System leakage (%)">
                  <Input value={details.leakage} onChange={(event) => set("leakage", event.target.value)} maxLength={30} inputMode="decimal" />
                </Field>
                <Field label="Runtime">
                  <Input value={details.runtime} onChange={(event) => set("runtime", event.target.value)} maxLength={40} />
                </Field>
              </div>
            ) : null}
          </Section>

          <Section title="Before service">
            <Field label="Physical condition of the instrument" hint="Optional">
              <Textarea value={details.physicalCondition} onChange={(event) => set("physicalCondition", event.target.value)} maxLength={1000} className="min-h-16" />
            </Field>
            <div className="rounded-lg bg-raised p-3">
              <p className="text-xs text-fg-3">Complaint (from the ticket)</p>
              <p className="mt-0.5 whitespace-pre-line text-sm text-fg">{context.problem || "-"}</p>
            </div>
            <Field label="Your observation" hint="Optional">
              <Textarea value={details.observation} onChange={(event) => set("observation", event.target.value)} maxLength={2000} className="min-h-16" />
            </Field>
          </Section>

          <Section title="Action taken">
            <Field label="Details of action taken">
              <Textarea value={workDone} onChange={(event) => setWorkDone(event.target.value)} required minLength={3} maxLength={2000} placeholder="What was checked, repaired, replaced or calibrated" />
            </Field>
            <Segmented
              label="Condition after service"
              options={deviceStatuses}
              value={condition}
              onChange={(value) => setCondition(value)}
              required
              columns="grid-cols-2 sm:grid-cols-4"
            />
            {condition === "Others" ? (
              <Field label="Specify the condition">
                <Input value={details.conditionOther} onChange={(event) => set("conditionOther", event.target.value)} maxLength={200} required />
              </Field>
            ) : null}
          </Section>

          <Section title="Spare parts and charges">
            <div className="flex flex-col gap-2">
              <div className="hidden grid-cols-[1fr_8rem_8rem_2.25rem] gap-2 text-xs text-fg-3 sm:grid">
                <span>Spare part used / required</span>
                <span>Challan No.</span>
                <span className="text-right">Cost (NRs.)</span>
                <span />
              </div>
              {parts.map((part, index) => (
                <div key={index} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-2 sm:grid-cols-[1fr_8rem_8rem_2.25rem] sm:border-0 sm:p-0">
                  <Input
                    value={part.name}
                    onChange={(event) => updatePart(index, { name: event.target.value })}
                    placeholder="Part name"
                    aria-label={`Part ${index + 1} name`}
                    maxLength={160}
                    className="col-span-2 sm:col-span-1"
                  />
                  <Input value={part.challanNo} onChange={(event) => updatePart(index, { challanNo: event.target.value })} placeholder="Challan No." aria-label={`Part ${index + 1} challan number`} maxLength={60} />
                  <Input
                    value={part.cost}
                    onChange={(event) => updatePart(index, { cost: event.target.value })}
                    placeholder="0.00"
                    inputMode="decimal"
                    aria-label={`Part ${index + 1} cost`}
                    className="text-right tabular"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="col-span-2 size-10 justify-self-end sm:col-span-1"
                    aria-label={`Remove part ${index + 1}`}
                    onClick={() => setParts((current) => (current.length > 1 ? current.filter((_, partIndex) => partIndex !== index) : [{ name: "", challanNo: "", cost: "" }]))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              {parts.length < REPORT_MAX_PARTS ? (
                <button
                  type="button"
                  onClick={() => setParts((current) => [...current, { name: "", challanNo: "", cost: "" }])}
                  className="inline-flex items-center gap-1.5 self-start rounded px-1 py-0.5 text-xs text-fg-2 hover:text-fg"
                >
                  <Plus className="size-3.5" />
                  Add part
                </button>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Service charges (NRs.)" hint="Optional">
                <Input value={details.serviceCharge} onChange={(event) => set("serviceCharge", event.target.value)} inputMode="decimal" placeholder="0.00" className="tabular" />
              </Field>
              <div className="flex flex-col justify-end gap-1 rounded-lg bg-raised p-3">
                <span className="text-xs text-fg-3">Total charges</span>
                <span className="text-lg font-medium tabular text-fg">NRs. {formatAmount(totals.total)}</span>
              </div>
            </div>
          </Section>

          <Section title="Remarks">
            <Field label="Engineer's remarks" hint="Optional">
              <Textarea value={engineerRemarks} onChange={(event) => setEngineerRemarks(event.target.value)} maxLength={1000} className="min-h-16" />
            </Field>
            <Field label="Customer's remarks" hint="Optional">
              <Textarea value={details.customerRemarks} onChange={(event) => set("customerRemarks", event.target.value)} maxLength={1000} className="min-h-16" />
            </Field>
          </Section>

          <Section title="Sign-off">
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium text-fg">Technical person · {context.engineerName || "Engineer"}</p>
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-fg-2">Signature</span>
                  <SignaturePad onChange={setEngineerSignature} disabled={submitting} />
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium text-fg">Customer</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Name">
                    <Input value={customerName} onChange={(event) => setCustomerName(event.target.value)} required maxLength={120} autoComplete="off" />
                  </Field>
                  <Field label="Designation">
                    <Input value={customerDesignation} onChange={(event) => setCustomerDesignation(event.target.value)} maxLength={120} autoComplete="off" />
                  </Field>
                  <Field label="Phone" className="sm:col-span-2">
                    <Input value={details.customerPhone} onChange={(event) => set("customerPhone", event.target.value)} maxLength={40} inputMode="tel" autoComplete="off" />
                  </Field>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-fg-2">Signature</span>
                  <SignaturePad onChange={setCustomerSignature} disabled={submitting} />
                </div>
              </div>
            </div>
          </Section>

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
