"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { splitEmailsClient } from "@/lib/format";
import type { Customer } from "@/types/service";

const customerTypes = ["Hospital", "Laboratory", "Medical College", "Clinic", "Diagnostic Center", "Other"];

export function CustomerForm({ customer }: { customer?: Customer }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [emails, setEmails] = useState<string[]>(() => {
    const existing = splitEmailsClient(customer?.Email);
    return existing.length ? existing : [""];
  });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries()) as Partial<Customer>;
    payload.Email = emails.map((email) => email.trim()).filter(Boolean).join(", ");

    setSubmitting(true);
    try {
      const response = await fetch(customer ? `/api/customers/${customer.CustomerID}` : "/api/customers", {
        method: customer ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save");
      toast.success(customer ? "Institution updated" : "Institution added");
      router.push(customer ? "/settings#institutions" : "/machines");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-3xl gap-4 rounded-xl border border-line bg-surface p-5 md:grid-cols-2">
      <Field label="Institution name" className="md:col-span-2">
        <Input name="NameOfCustomer" required maxLength={160} defaultValue={customer?.NameOfCustomer} />
      </Field>
      <Field label="Type">
        <SelectNative name="CustomerType" defaultValue={customer?.CustomerType || "Hospital"}>
          {customerTypes.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </SelectNative>
      </Field>
      <Field label="Contact person">
        <Input name="ContactPerson" maxLength={120} defaultValue={customer?.ContactPerson} />
      </Field>
      <Field label="Mobile number" hint="Used for SMS alerts. Separate more than one with commas.">
        <Input name="Phone" required inputMode="tel" placeholder="98XXXXXXXX" defaultValue={customer?.Phone} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Email for service reports</span>
        <div className="flex flex-col gap-2">
          {emails.map((email, index) => (
            <div key={index} className="flex gap-2">
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmails((items) => items.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))}
                placeholder="name@institution.org"
                aria-label={`Email ${index + 1}`}
              />
              {emails.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove email"
                  onClick={() => setEmails((items) => items.filter((_, itemIndex) => itemIndex !== index))}
                >
                  <X />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
        {emails.length < 5 ? (
          <button
            type="button"
            onClick={() => setEmails((items) => [...items, ""])}
            className="inline-flex items-center gap-1.5 self-start rounded px-1 py-0.5 text-xs text-fg-2 hover:text-fg"
          >
            <Plus className="size-3.5" />
            Add another email
          </button>
        ) : null}
      </div>
      <Field label="Address" className="md:col-span-2">
        <Input name="Address" maxLength={200} defaultValue={customer?.Address} />
      </Field>
      <Field label="District">
        <Input name="District" maxLength={80} defaultValue={customer?.District} />
      </Field>
      <Field label="Province">
        <Input name="Province" maxLength={80} defaultValue={customer?.Province} />
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4 md:col-span-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button disabled={submitting}>{submitting ? "Saving" : customer ? "Save changes" : "Add institution"}</Button>
      </div>
    </form>
  );
}
