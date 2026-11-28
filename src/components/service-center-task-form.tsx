"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createServiceCenterTask } from "@/lib/service-center-actions";

/** Admins pick the engineer; engineers log a task for themselves. */
export function ServiceCenterTaskForm({
  movementId,
  engineers,
}: {
  movementId: string;
  engineers?: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const assigning = Boolean(engineers);

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Plus />
        {assigning ? "Assign task" : "Add task"}
      </Button>
    );
  }

  return (
    <ActionForm action={createServiceCenterTask} onSuccess={() => setOpen(false)} className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <input type="hidden" name="movementId" value={movementId} />
      {assigning ? (
        <SelectNative name="engineerId" required defaultValue="" aria-label="Engineer">
          <option value="" disabled>
            Assign to engineer
          </option>
          {engineers?.map((engineer) => (
            <option key={engineer.id} value={engineer.id}>
              {engineer.name}
            </option>
          ))}
        </SelectNative>
      ) : null}
      <Input name="title" placeholder="Task, e.g. replace power board" maxLength={160} required aria-label="Task" />
      <Textarea name="remarks" placeholder="Notes (optional)" maxLength={1000} className="min-h-16" aria-label="Notes" />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <SubmitButton size="sm" pendingText="Saving">
          {assigning ? "Assign" : "Add task"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
