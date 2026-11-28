"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { LeaveRequest, LeaveRequestStatus } from "@/types/service";

function variant(status: LeaveRequestStatus) {
  if (status === "Approved") return "green";
  if (status === "Rejected") return "rose";
  return "amber";
}

export function LeaveRequestsAdmin({ initialRequests, canReview = true }: { initialRequests: LeaveRequest[]; canReview?: boolean }) {
  const [requests, setRequests] = useState(initialRequests);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState("");

  async function review(leaveRequestId: string, status: "Approved" | "Rejected") {
    setLoadingId(leaveRequestId);
    try {
      const response = await fetch("/api/leave-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaveRequestId, status, reviewReason: reasons[leaveRequestId] ?? "" }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Could not save leave decision");
      }
      const data = (await response.json()) as { leaveRequest: LeaveRequest };
      setRequests((items) => items.map((item) => (item.LeaveRequestID === leaveRequestId ? data.leaveRequest : item)));
      toast.success(`Leave ${status.toLowerCase()}`);
    } catch (error) {
      toast.error("Leave decision failed", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setLoadingId("");
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[15px] font-medium text-fg">Leave requests</h2>
      <div className="grid gap-3">
        {requests.map((request) => (
          <div key={request.LeaveRequestID} className="rounded-xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-fg">{request.EngineerName}</p>
                <p className="text-sm text-fg-3">
                  {formatDate(request.LeaveDate)} · requested {formatDateTime(request.CreatedAt)}
                </p>
              </div>
              <Badge variant={variant(request.Status)}>{request.Status}</Badge>
            </div>
            <p className="mt-3 text-sm text-fg-2">{request.Reason}</p>
            {request.Status === "Pending" && canReview ? (
              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-start">
                <Textarea
                  className="min-h-20"
                  placeholder="Reason (optional)"
                  value={reasons[request.LeaveRequestID] ?? ""}
                  onChange={(event) => setReasons((current) => ({ ...current, [request.LeaveRequestID]: event.target.value }))}
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loadingId === request.LeaveRequestID}
                  onClick={() => review(request.LeaveRequestID, "Approved")}
                >
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={loadingId === request.LeaveRequestID}
                  onClick={() => review(request.LeaveRequestID, "Rejected")}
                >
                  Reject
                </Button>
              </div>
            ) : (
              request.ReviewReason ? <p className="mt-2 text-xs text-fg-3">{request.ReviewReason}</p> : null
            )}
          </div>
        ))}
        {!requests.length ? (
          <p className="text-sm text-fg-3">No leave requests</p>
        ) : null}
      </div>
    </section>
  );
}
