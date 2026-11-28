"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Detail, Field } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { isBreakdownServiceType, serviceTypes } from "@/lib/constants";
import { assignableEngineers, engineerOptionLabel } from "@/lib/engineers";
import { cn, formatDate, todayKey } from "@/lib/utils";
import type { Customer, Engineer, Machine, Ticket } from "@/types/service";

const schema = z.object({
  CustomerID: z.string().min(1, "Choose an institution"),
  MachineID: z.string().min(1, "Choose a machine"),
  TicketTitle: z.string().trim().min(3, "Title is too short"),
  ProblemDescription: z.string().trim().min(5, "Describe the problem"),
  ServiceType: z.string().min(1),
  AssignedEngineer: z.string().min(1, "Assign an engineer"),
  AssistedBy: z.string().optional(),
  TicketStatus: z.string().min(1),
  VisitDate: z.string().optional(),
});

type TicketFormValues = z.infer<typeof schema>;

export function TicketForm({
  customers,
  machines,
  engineers,
  ticket,
  initialMachineId,
}: {
  customers: Customer[];
  machines: Machine[];
  engineers: Engineer[];
  ticket?: Ticket;
  initialMachineId?: string;
}) {
  const router = useRouter();
  const initialMachine = machines.find((machine) => machine.MachineID === (ticket?.MachineID ?? initialMachineId));
  const form = useForm<TicketFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      CustomerID: ticket?.CustomerID ?? initialMachine?.CustomerID ?? "",
      MachineID: initialMachine?.MachineID ?? "",
      TicketTitle: ticket?.TicketTitle ?? "",
      ProblemDescription: ticket?.ProblemDescription ?? "",
      ServiceType: ticket?.ServiceType ?? "Breakdown (On-site Addressed)",
      AssignedEngineer: ticket?.AssignedEngineer ?? "",
      AssistedBy: ticket?.AssistedBy ?? "",
      TicketStatus: ticket?.TicketStatus ?? "Pending",
      VisitDate: ticket?.VisitDate || todayKey(),
    },
  });
  const [customerId, setCustomerId] = useState(form.getValues("CustomerID"));
  const machineId = form.watch("MachineID");
  const serviceType = form.watch("ServiceType");
  const status = form.watch("TicketStatus");
  const errors = form.formState.errors;

  const customerMachines = useMemo(() => machines.filter((machine) => !customerId || machine.CustomerID === customerId), [customerId, machines]);
  const selectedMachine = machines.find((machine) => machine.MachineID === machineId);
  const selectedCustomer = customers.find((customer) => customer.CustomerID === customerId);
  const selectableEngineers = assignableEngineers(engineers, ticket?.AssignedEngineer);

  function onCustomerChange(value: string) {
    setCustomerId(value);
    form.setValue("CustomerID", value, { shouldValidate: form.formState.isSubmitted });
    if (selectedMachine && selectedMachine.CustomerID !== value) form.setValue("MachineID", "");
  }

  async function onSubmit(values: TicketFormValues) {
    const response = await fetch(ticket ? `/api/tickets/${ticket.TicketID}` : "/api/tickets", {
      method: ticket ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ticket ? values : { ...values, TicketStatus: undefined }),
    });
    const data = (await response.json().catch(() => null)) as { ticket?: Ticket; error?: string } | null;
    if (!response.ok || !data?.ticket) {
      toast.error(data?.error ?? "Could not save the ticket");
      return;
    }
    toast.success(ticket ? "Ticket updated" : "Ticket created");
    router.push(`/tickets/${data.ticket.TicketID}`);
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Institution">
            <SelectNative value={customerId} onChange={(event) => onCustomerChange(event.target.value)}>
              <option value="">Choose institution</option>
              {customers.map((customer) => (
                <option key={customer.CustomerID} value={customer.CustomerID}>
                  {customer.NameOfCustomer}
                </option>
              ))}
            </SelectNative>
            <FieldError message={errors.CustomerID?.message} />
          </Field>
          <Field label="Machine">
            <SelectNative {...form.register("MachineID")} disabled={!customerMachines.length}>
              <option value="">{customerId && !customerMachines.length ? "No machines at this institution" : "Choose machine"}</option>
              {customerMachines.map((machine) => (
                <option key={machine.MachineID} value={machine.MachineID}>
                  {[machine.Model || machine.DeviceName, machine.SerialNumber, machine.Department].filter(Boolean).join(" · ")}
                </option>
              ))}
            </SelectNative>
            <FieldError message={errors.MachineID?.message} />
          </Field>
          <Field label="Title" className="md:col-span-2">
            <Input {...form.register("TicketTitle")} placeholder="Short summary of the issue" maxLength={160} />
            <FieldError message={errors.TicketTitle?.message} />
          </Field>
          <Field label="Problem" className="md:col-span-2">
            <Textarea {...form.register("ProblemDescription")} placeholder="Complaint, error codes, what the user observed" maxLength={2000} />
            <FieldError message={errors.ProblemDescription?.message} />
          </Field>
          <Field label="Service type">
            <SelectNative {...form.register("ServiceType")}>
              {serviceTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </SelectNative>
          </Field>
          <Field label="Visit date">
            <DateInput value={form.watch("VisitDate") ?? ""} onChange={(value) => form.setValue("VisitDate", value, { shouldDirty: true })} aria-label="Visit date" />
          </Field>
          <Field label="Engineer">
            <SelectNative {...form.register("AssignedEngineer")}>
              <option value="">Assign engineer</option>
              {selectableEngineers.map((engineer) => (
                <option key={engineer.EngineerID} value={engineer.EngineerID}>
                  {engineerOptionLabel(engineer)}
                </option>
              ))}
            </SelectNative>
            <FieldError message={errors.AssignedEngineer?.message} />
          </Field>
          <Field label="Assisted by" hint="Optional">
            <Input {...form.register("AssistedBy")} maxLength={200} />
          </Field>
          {ticket ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-fg-2">Status</span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-raised p-1">
                {["Pending", "Closed"].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => form.setValue("TicketStatus", value, { shouldDirty: true })}
                    className={cn(
                      "h-8 rounded-md text-sm transition-colors duration-150",
                      status === value ? "bg-surface font-medium text-fg shadow-[0_1px_2px_rgb(0_0_0/0.06)]" : "text-fg-2 hover:text-fg",
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        {!ticket && isBreakdownServiceType(serviceType) ? (
          <p className="text-xs text-fg-3">If SMS alerts are on, the institution gets a breakdown SMS when this ticket is created.</p>
        ) : null}
        <div className="flex justify-end border-t border-line pt-4">
          <Button disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving" : ticket ? "Save changes" : "Create ticket"}</Button>
        </div>
      </div>

      <aside className="rounded-xl border border-line bg-surface p-5 xl:self-start">
        <h2 className="text-[15px] font-medium text-fg">Machine</h2>
        {selectedMachine ? (
          <dl className="mt-4 grid gap-4">
            <Detail label="Device">{[selectedMachine.Brand, selectedMachine.Model].filter(Boolean).join(" ")}</Detail>
            <Detail label="Serial number">{selectedMachine.SerialNumber || "Not set"}</Detail>
            <Detail label="Coverage">{selectedMachine.ContractType}</Detail>
            <Detail label="Warranty until">{formatDate(selectedMachine.WarrantyExpiry)}</Detail>
            <Detail label="Institution phone">{selectedCustomer?.Phone || "Not set"}</Detail>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-fg-3">Choose a machine to see its coverage.</p>
        )}
      </aside>
    </form>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-xs text-negative">{message}</span> : null;
}
