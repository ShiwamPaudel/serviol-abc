import { DepartmentField } from "@/components/department-field";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { StatusDot } from "@/components/page";
import { ServiceCenterTaskForm } from "@/components/service-center-task-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import {
  SERVICE_CENTER_DEPLOYED_STATUS,
  SERVICE_CENTER_REPAIRED_STATUS,
  SERVICE_CENTER_UNDER_REPAIR_STATUS,
  machineLabel,
} from "@/lib/service-center";
import { closeServiceCenterTask, deployServiceCenterMachine, markServiceCenterRepaired } from "@/lib/service-center-actions";
import { formatDateTime } from "@/lib/utils";
import type { Customer, Machine, ServiceCenterMovement, ServiceCenterTask } from "@/types/service";

export function movementTone(status: string) {
  if (status === SERVICE_CENTER_REPAIRED_STATUS || status === SERVICE_CENTER_DEPLOYED_STATUS) return "green" as const;
  if (status === SERVICE_CENTER_UNDER_REPAIR_STATUS) return "amber" as const;
  return "teal" as const;
}

type LogEntry = { at: string; title: string; detail?: string };

/** Everything that happened during one stay in the service center, oldest first. */
export function movementLog(movement: ServiceCenterMovement, tasks: ServiceCenterTask[]): LogEntry[] {
  const entries: LogEntry[] = [
    {
      at: movement.ReceivedAt,
      title: `Received from ${movement.FromCustomerName || "institution"}`,
      detail: [movement.ReceivedBy, movement.Remarks].filter(Boolean).join(" · "),
    },
  ];
  for (const task of tasks) {
    entries.push({
      at: task.CreatedAt,
      title: `${task.Title} - ${task.EngineerName}`,
      detail: [task.AssignedBy ? `Assigned by ${task.AssignedBy}` : "", task.Remarks].filter(Boolean).join(" · "),
    });
    if (task.ClosedAt) entries.push({ at: task.ClosedAt, title: `Done: ${task.Title}`, detail: task.ClosedRemarks || task.EngineerName });
  }
  if (movement.RepairedAt) entries.push({ at: movement.RepairedAt, title: "Marked repaired", detail: movement.RepairedBy });
  if (movement.Status === SERVICE_CENTER_DEPLOYED_STATUS && movement.ClosedAt) {
    entries.push({
      at: movement.ClosedAt,
      title: `Deployed to ${movement.ToCustomerName}`,
      detail: [movement.ToDepartment, movement.DeployedBy].filter(Boolean).join(" · "),
    });
  }
  return entries.sort((a, b) => a.at.localeCompare(b.at));
}

export function RepairLog({ entries }: { entries: LogEntry[] }) {
  return (
    <ol className="flex flex-col">
      {entries.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="relative flex gap-3 pb-3 last:pb-0">
          {index < entries.length - 1 ? <span className="absolute left-[3px] top-3 h-full w-px bg-line" aria-hidden /> : null}
          <span className="mt-1.5 size-[7px] shrink-0 rounded-full bg-fg-3/50" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm text-fg">{entry.title}</p>
            <p className="text-xs text-fg-3">{[formatDateTime(entry.at), entry.detail].filter(Boolean).join(" · ")}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ServiceCenterPanel({
  machine,
  movement,
  tasks,
  customers,
  engineers,
  currentEngineerId,
  isAdmin,
  showMachineLink,
}: {
  machine: Machine;
  movement: ServiceCenterMovement;
  tasks: ServiceCenterTask[];
  customers: Customer[];
  engineers: { id: string; name: string }[];
  currentEngineerId: string;
  isAdmin: boolean;
  showMachineLink?: boolean;
}) {
  const repaired = movement.Status === SERVICE_CENTER_REPAIRED_STATUS;
  const openTasks = tasks.filter((task) => task.Status !== "Closed");

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>
            {showMachineLink ? (
              <Link href={`/machines/${machine.MachineID}`} className="underline-offset-4 hover:underline">
                {machineLabel(machine)}
              </Link>
            ) : (
              "Service center"
            )}
          </CardTitle>
          <p className="mt-1 text-sm text-fg-3">
            From {movement.FromCustomerName || "institution"}
            {movement.FromDepartment ? `, ${movement.FromDepartment}` : ""} · {formatDateTime(movement.ReceivedAt)}
          </p>
        </div>
        <StatusDot tone={movementTone(movement.Status)}>{movement.Status}</StatusDot>
      </CardHeader>
      <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-4">
          {openTasks.length ? (
            <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
              {openTasks.map((task) => (
                <li key={task.TaskID} className="flex flex-col gap-2 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-fg">{task.Title}</p>
                      <p className="text-xs text-fg-3">
                        {task.EngineerName} · {formatDateTime(task.CreatedAt)}
                      </p>
                    </div>
                    <StatusDot tone="amber">Open</StatusDot>
                  </div>
                  {task.Remarks ? <p className="text-sm text-fg-2">{task.Remarks}</p> : null}
                  {isAdmin || task.EngineerID === currentEngineerId ? (
                    <ActionForm action={closeServiceCenterTask} className="flex gap-2">
                      <input type="hidden" name="taskId" value={task.TaskID} />
                      <Input name="closedRemarks" placeholder="What was done" className="h-8" maxLength={1000} aria-label="Closing note" />
                      <SubmitButton size="sm" variant="secondary" pendingText="Saving">
                        Mark done
                      </SubmitButton>
                    </ActionForm>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <div>
            <p className="mb-2 text-xs text-fg-3">Repair log</p>
            <RepairLog entries={movementLog(movement, tasks)} />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {isAdmin ? (
            <ServiceCenterTaskForm movementId={movement.MovementID} engineers={engineers} />
          ) : currentEngineerId ? (
            <ServiceCenterTaskForm movementId={movement.MovementID} />
          ) : null}

          {isAdmin ? (
            <div className="flex flex-col gap-3 rounded-lg border border-line p-3">
              <ActionForm action={markServiceCenterRepaired}>
                <input type="hidden" name="movementId" value={movement.MovementID} />
                <SubmitButton variant="secondary" size="sm" className="w-full" disabled={repaired} pendingText="Saving">
                  {repaired ? "Repaired" : "Mark repaired"}
                </SubmitButton>
              </ActionForm>
              <ActionForm action={deployServiceCenterMachine} className="flex flex-col gap-2">
                <input type="hidden" name="movementId" value={movement.MovementID} />
                <SelectNative name="customerId" defaultValue={movement.FromCustomerID} required className="h-9" aria-label="Deploy to">
                  <option value="">Deploy to</option>
                  {customers.map((customer) => (
                    <option key={customer.CustomerID} value={customer.CustomerID}>
                      {customer.NameOfCustomer}
                    </option>
                  ))}
                </SelectNative>
                <DepartmentField name="department" defaultValue={movement.FromDepartment} compact />
                <SubmitButton size="sm" disabled={!repaired} pendingText="Deploying">
                  Deploy
                </SubmitButton>
                {!repaired ? <p className="text-xs text-fg-3">Mark repaired before deploying.</p> : null}
              </ActionForm>
            </div>
          ) : repaired ? (
            <p className="text-sm text-fg-3">Repaired and waiting for deployment.</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
