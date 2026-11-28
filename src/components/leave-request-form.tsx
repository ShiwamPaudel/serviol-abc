"use client";

import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Textarea } from "@/components/ui/textarea";
import { todayKey } from "@/lib/utils";

export function LeaveRequestForm() {
  const [leaveDate, setLeaveDate] = useState(todayKey());
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await fetch("/api/leave-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaveDate, reason }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Could not submit leave request");
      }
      setReason("");
      toast.success("Leave request sent");
    } catch (error) {
      toast.error("Leave request failed", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-line bg-surface p-4">
      <div className="grid gap-3 md:grid-cols-[180px_1fr_auto] md:items-end">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Leave date</span>
          <DateInput value={leaveDate} onChange={setLeaveDate} required aria-label="Leave date" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-fg-2">Reason</span>
          <Textarea
            className="min-h-10 py-2 md:min-h-10"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Reason for leave"
            required
          />
        </label>
        <Button disabled={loading}>
          <CalendarPlus className="size-4" />
          {loading ? "Sending" : "Request"}
        </Button>
      </div>
    </form>
  );
}
