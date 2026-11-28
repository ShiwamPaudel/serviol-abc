"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Field } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DeviceModel } from "@/types/service";

export function DeviceModelForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries()) as Partial<DeviceModel>;

    setSubmitting(true);
    try {
      const response = await fetch("/api/device-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save");
      toast.success("Device model added");
      router.push("/machines/new");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-3xl gap-4 rounded-xl border border-line bg-surface p-5 md:grid-cols-2">
      <Field label="Brand">
        <Input name="BrandName" required maxLength={80} />
      </Field>
      <Field label="Model">
        <Input name="Model" required maxLength={120} />
      </Field>
      <Field label="PMS every (days)" hint="Used to schedule PMS for each installation">
        <Input name="PMSFrequency" type="number" min="1" required />
      </Field>
      <Field label="Image URL" hint="Optional">
        <Input name="ImageURL" type="url" placeholder="https://" />
      </Field>
      <div className="flex justify-end border-t border-line pt-4 md:col-span-2">
        <Button disabled={submitting}>{submitting ? "Saving" : "Add model"}</Button>
      </div>
    </form>
  );
}
