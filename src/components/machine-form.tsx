"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addDays, addMonths, formatDate } from "@/lib/utils";
import type { Customer, DeviceModel, Installation } from "@/types/service";

function parseDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function customerLabel(customer: Customer) {
  return customer.NameOfCustomer || customer.HospitalName || "";
}

function modelLabel(model: DeviceModel) {
  return model.Model || model.BrandName || "";
}

export function MachineForm({ customers, deviceModels }: { customers: Customer[]; deviceModels: DeviceModel[] }) {
  const router = useRouter();
  const [installationDate, setInstallationDate] = useState(new Date().toISOString().slice(0, 10));
  const [warrantyYears, setWarrantyYears] = useState("1");
  const [modelId, setModelId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sortedCustomers = useMemo(
    () => [...customers].sort((a, b) => collator.compare(customerLabel(a), customerLabel(b))),
    [customers],
  );
  const sortedDeviceModels = useMemo(
    () => [...deviceModels].sort((a, b) => collator.compare(modelLabel(a), modelLabel(b))),
    [deviceModels],
  );
  const selectedModel = deviceModels.find((model) => model.ModelID === modelId);

  const preview = useMemo(() => {
    const installed = parseDate(installationDate);
    const years = Number(warrantyYears);
    const interval = Number(selectedModel?.PMSFrequency ?? 0);
    if (!installed || !Number.isFinite(years) || years <= 0 || !Number.isFinite(interval) || interval <= 0) {
      return { expiry: "", pmsDates: [] as string[] };
    }

    const expiry = addMonths(installed, years * 12);
    const pmsDates: string[] = [];
    let next = addDays(installed, interval);
    while (next <= expiry && pmsDates.length < 8) {
      pmsDates.push(formatDate(next));
      next = addDays(next, interval);
    }

    return { expiry: formatDate(expiry), pmsDates };
  }, [installationDate, selectedModel?.PMSFrequency, warrantyYears]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries()) as Partial<Installation>;

    try {
      const response = await fetch("/api/machines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? "Could not save the installation");
        setIsSubmitting(false);
        return;
      }

      const data = (await response.json()) as { installation: Installation; pms: unknown[] };
      toast.success("Installation added", { description: `${data.pms.length} PMS dates scheduled` });
      router.push(`/machines?q=${encodeURIComponent(data.installation.SerialNumber)}`);
      router.refresh();
    } catch {
      toast.error("Could not save. Check your connection.");
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-5 lg:grid-cols-2">
        <label className="flex flex-col gap-1.5 lg:col-span-2">
          <span className="text-sm font-medium text-fg-2">Institution</span>
          <SelectNative name="CustomerID" required>
            <option value="">Choose institution</option>
            {sortedCustomers.map((customer) => (
              <option key={customer.CustomerID} value={customer.CustomerID}>
                {customerLabel(customer)}
              </option>
            ))}
          </SelectNative>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Department</span>
          <Input name="Department" placeholder="ICU, OT, Radiology" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Device model</span>
          <SelectNative name="ModelID" required value={modelId} onChange={(event) => setModelId(event.target.value)}>
            <option value="">Choose model</option>
            {sortedDeviceModels.map((model) => (
              <option key={model.ModelID} value={model.ModelID}>
                {modelLabel(model)}
              </option>
            ))}
          </SelectNative>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Brand</span>
          <Input value={selectedModel?.BrandName ?? ""} readOnly placeholder="From model" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">PMS every</span>
          <Input value={selectedModel?.PMSFrequency ? `${selectedModel.PMSFrequency} days` : ""} readOnly placeholder="From model" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Serial number</span>
          <Input name="SerialNumber" required />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Installation date</span>
          <Input
            name="InstallationDate"
            type="date"
            required
            value={installationDate}
            onChange={(event) => setInstallationDate(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Warranty (years)</span>
          <Input
            name="WarrantyYears"
            type="number"
            min="0.1"
            step="0.1"
            required
            value={warrantyYears}
            onChange={(event) => setWarrantyYears(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 lg:col-span-2">
          <span className="text-sm font-medium text-fg-2">Image URL</span>
          <Input name="ImageURL" type="url" placeholder="Optional" />
        </label>
        <label className="flex flex-col gap-1.5 lg:col-span-2">
          <span className="text-sm font-medium text-fg-2">Remarks</span>
          <Textarea name="Remarks" />
        </label>
        <div className="flex justify-end lg:col-span-2">
          <Button disabled={isSubmitting}>
            {isSubmitting ? "Saving" : "Add installation"}
          </Button>
        </div>
      </div>

      <aside className="flex flex-col gap-4 xl:self-start">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-[15px] font-medium text-fg">Schedule preview</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-3">Warranty expiry</dt>
              <dd className="font-medium text-fg">{preview.expiry || "-"}</dd>
            </div>
            <div>
              <dt className="text-fg-3">First PMS dates</dt>
              <dd className="mt-2 space-y-1">
                {preview.pmsDates.length ? (
                  preview.pmsDates.map((date) => (
                    <span key={date} className="mr-3 inline-block text-sm tabular text-fg-2">
                      {date}
                    </span>
                  ))
                ) : (
                  <span className="text-fg-3">Choose a model</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </aside>
    </form>
  );
}
