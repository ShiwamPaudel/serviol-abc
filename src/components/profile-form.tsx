"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ProfileForm({ name }: { name?: string | null; email?: string | null; role?: string }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  async function submit(formData: FormData) {
    const nextName = String(formData.get("name") ?? "");
    const password = String(formData.get("password") ?? "");

    setIsSaving(true);
    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nextName, password }),
    });
    setIsSaving(false);

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      toast.error(data?.error || "Could not update profile");
      return;
    }

    toast.success("Profile updated");
    router.refresh();
  }

  return (
    <form action={submit} className="grid gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">Name</span>
        <Input name="name" defaultValue={name ?? ""} required />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg-2">New password</span>
        <Input name="password" type="password" placeholder="Leave blank to keep it" minLength={8} autoComplete="new-password" />
      </label>
      <div className="flex justify-end border-t border-line pt-4">
        <Button disabled={isSaving}>
          {isSaving ? "Saving" : "Save"}
        </Button>
      </div>
    </form>
  );
}
