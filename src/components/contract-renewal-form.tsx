"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { todayKey } from "@/lib/utils";
import type { Customer, Machine } from "@/types/service";

export function ContractRenewalForm({ customers, machines }: { customers: Customer[]; machines: Machine[] }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const customerMachines = useMemo(
    () => machines.filter((machine) => !customerId || machine.CustomerID === customerId),
    [customerId, machines],
  );
  const selectedMachine = machines.find((machine) => machine.MachineID === machineId);
  const defaultInterval = selectedMachine?.PMSIntervalDays || selectedMachine?.PMSFrequency || "90";

  async function submit(formData: FormData) {
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machineId,
          contractType: formData.get("contractType"),
          contractStart: formData.get("contractStart"),
          renewalYears: formData.get("renewalYears"),
          pmsIntervalDays: formData.get("pmsIntervalDays"),
          remarks: formData.get("remarks"),
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error || "Could not update contract");
        setIsSubmitting(false);
        return;
      }

      toast.success("Renewal saved", { description: "PMS dates scheduled" });
      router.push("/contracts");
      router.refresh();
    } catch {
      toast.error("Could not update contract");
      setIsSubmitting(false);
    }
  }

  return (
    <form action={submit} className="grid gap-4 lg:grid-cols-2">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Institution</span>
        <SelectNative
          value={customerId}
          onChange={(event) => {
            setCustomerId(event.target.value);
            setMachineId("");
          }}
          aria-label="Customer"
        >
          <option value="">Choose institution</option>
          {customers.map((customer) => (
            <option key={customer.CustomerID} value={customer.CustomerID}>
              {customer.NameOfCustomer}
            </option>
          ))}
        </SelectNative>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Machine</span>
        <SelectNative value={machineId} onChange={(event) => setMachineId(event.target.value)} aria-label="Machine">
          <option value="">Choose machine</option>
          {customerMachines.map((machine) => (
            <option key={machine.MachineID} value={machine.MachineID}>
              {[machine.Model, machine.SerialNumber, machine.Department].filter(Boolean).join(" - ")}
            </option>
          ))}
        </SelectNative>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Contract type</span>
        <SelectNative name="contractType" defaultValue="AMC" aria-label="Contract type">
          <option value="AMC">AMC</option>
          <option value="CMC">CMC</option>
          <option value="RRC">RRC</option>
        </SelectNative>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Renewal years</span>
        <Input name="renewalYears" type="number" min="1" step="1" defaultValue="1" aria-label="Renewal years" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Contract start</span>
        <DateInput name="contractStart" defaultValue={todayKey()} aria-label="Contract start" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">PMS every (days)</span>
        <Input name="pmsIntervalDays" type="number" min="1" step="1" value={defaultInterval} readOnly aria-label="PMS interval days" />
      </label>
      <label className="flex flex-col gap-1.5 lg:col-span-2">
        <span className="text-sm font-medium text-fg-2">Remarks</span>
        <Input name="remarks" placeholder="Pricing, reagent terms (optional)" aria-label="Remarks" />
      </label>
      <div className="flex justify-end border-t border-line pt-4 lg:col-span-2">
        <Button disabled={isSubmitting || !machineId}>
          {isSubmitting ? "Saving" : "Create renewal"}
        </Button>
      </div>
    </form>
  );
}
