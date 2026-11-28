"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Field } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function EngineerAccountForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      const response = await fetch("/api/engineers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(data?.error || "Could not create engineer");
      toast.success("Engineer added");
      router.push("/engineers");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create engineer");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-4 rounded-xl border border-line bg-surface p-5 md:grid-cols-2">
      <Field label="Name">
        <Input name="EngineerName" required maxLength={120} />
      </Field>
      <Field label="Phone">
        <Input name="Phone" inputMode="tel" maxLength={20} />
      </Field>
      <Field label="Login email">
        <Input name="Email" type="email" required autoComplete="off" />
      </Field>
      <Field label="Initial password" hint="At least 8 characters">
        <Input name="Password" type="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <Field label="Department">
        <Input name="Department" maxLength={80} />
      </Field>
      <Field label="Title">
        <Input name="Role" defaultValue="Engineer" maxLength={80} />
      </Field>
      <div className="flex justify-end border-t border-line pt-4 md:col-span-2">
        <Button disabled={submitting}>{submitting ? "Creating" : "Create engineer"}</Button>
      </div>
    </form>
  );
}
