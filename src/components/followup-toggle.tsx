"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function FollowupToggle({ followupId, done, canEdit }: { followupId: string; done: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(done);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    const next = !value;
    setValue(next);
    setSaving(true);
    try {
      const response = await fetch(`/api/followups/${followupId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: next }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setValue(!next);
      toast.error("Could not update the follow-up");
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      disabled={!canEdit || saving}
      onClick={toggle}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 disabled:cursor-default",
        value ? "border-positive/25 bg-positive/10 text-[#15803d]" : "border-line-strong bg-surface text-fg-2",
        canEdit && !saving && (value ? "hover:bg-positive/15" : "hover:bg-raised"),
      )}
    >
      <span className={cn("relative h-3.5 w-6 rounded-full transition-colors duration-150", value ? "bg-positive" : "bg-fg-3/40")} aria-hidden>
        <span className={cn("absolute left-0 top-0.5 size-2.5 rounded-full bg-white transition-transform duration-150 ease-out", value ? "translate-x-3" : "translate-x-0.5")} />
      </span>
      {value ? "Follow-up done" : "Pending"}
    </button>
  );
}
