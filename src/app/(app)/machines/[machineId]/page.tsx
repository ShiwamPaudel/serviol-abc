import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { auth } from "@/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { BackButton } from "@/components/back-button";
import { Detail, StatusDot } from "@/components/page";
import { RepairLog, ServiceCenterPanel, movementLog } from "@/components/service-center-panel";
import { ContractBadge, StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { contractLifecycleStatus } from "@/lib/coverage";
import { isEngineerActive } from "@/lib/engineers";
import { isAdmin } from "@/lib/permissions";
import { isOpenServiceCenterMovement } from "@/lib/service-center";
import { returnMachineToServiceCenter } from "@/lib/service-center-actions";
import { dataService } from "@/lib/turso/service";
import { formatDate, todayKey } from "@/lib/utils";

export default async function MachineDetailPage({ params }: { params: Promise<{ machineId: string }> }) {
  const { machineId } = await params;
  const [session, machines, customers, tickets, pmsSchedule, contracts, movements, tasks, engineers] = await Promise.all([
    auth(),
    dataService.machines(),
    dataService.customers(),
    dataService.tickets(),
    dataService.pmsSchedule(),
    dataService.contracts(),
    dataService.serviceCenterMovements(),
    dataService.serviceCenterTasks(),
    dataService.engineers(),
  ]);
  const machine = machines.find((item) => item.MachineID === machineId || item.InstallationID === machineId);
  if (!machine) notFound();

  const id = machine.InstallationID || machine.MachineID;
  const role = session?.user.role;
  const userIsAdmin = isAdmin(role);
  const isEngineer = role === "Engineer";
  const customer = customers.find((item) => item.CustomerID === machine.CustomerID);
  const machineTickets = tickets
    .filter((ticket) => (ticket.MachineID || ticket.InstallationID) === id)
    .filter((ticket) => !isEngineer || ticket.AssignedEngineer === session?.user.engineerId)
    .sort((a, b) => (b.TicketDate || "").localeCompare(a.TicketDate || ""));
  const machinePms = pmsSchedule.filter((pms) => pms.MachineID === id).sort((a, b) => a.DueDate.localeCompare(b.DueDate));
  const machineContracts = contracts.filter((contract) => contract.InstallationID === id).sort((a, b) => b.ContractEnd.localeCompare(a.ContractEnd));
  const machineMovements = movements.filter((movement) => movement.InstallationID === id).sort((a, b) => b.ReceivedAt.localeCompare(a.ReceivedAt));
  const openMovement = machineMovements.find(isOpenServiceCenterMovement);
  const pastMovements = machineMovements.filter((movement) => movement !== openMovement);
  const today = todayKey();
  const nextPms = machinePms.find((pms) => pms.Status !== "Completed" && pms.DueDate >= today);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-fg-3">{customer?.NameOfCustomer || machine.NameOfCustomer || "Institution not linked"}</p>
          <h1 className="mt-1 text-2xl font-medium text-fg">{[machine.Brand, machine.Model].filter(Boolean).join(" ") || "Machine"}</h1>
          <p className="mt-1 font-mono text-xs text-fg-3">
            S.N. {machine.SerialNumber || "not set"}
            {machine.Department ? <span className="font-sans"> · {machine.Department}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BackButton fallback="/machines" />
          {userIsAdmin && !openMovement ? (
            <ActionForm action={returnMachineToServiceCenter} confirmText="Move this machine to the service center?">
              <input type="hidden" name="installationId" value={id} />
              <SubmitButton variant="secondary" pendingText="Moving">
                Send to service center
              </SubmitButton>
            </ActionForm>
          ) : null}
          {userIsAdmin ? (
            <Button asChild>
              <Link href={`/tickets/new?machineId=${encodeURIComponent(machine.MachineID)}`}>
                <Plus />
                New ticket
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <Card>
        <CardContent className="pt-5">
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <Detail label="Coverage">
              <ContractBadge contract={machine.ContractType} />
            </Detail>
            <Detail label="Installed">{formatDate(machine.InstallationDate)}</Detail>
            <Detail label="Warranty until">{formatDate(machine.WarrantyExpiry)}</Detail>
            <Detail label="Next PMS">{formatDate(nextPms?.DueDate)}</Detail>
            <Detail label="PMS every">{machine.PMSFrequency ? `${machine.PMSFrequency} days` : "Not set"}</Detail>
            <Detail label="Tickets">
              <span className="tabular">{machineTickets.length}</span>
            </Detail>
          </dl>
          {machine.Remarks ? <p className="mt-4 border-t border-line pt-4 text-sm text-fg-2">{machine.Remarks}</p> : null}
        </CardContent>
      </Card>

      {openMovement ? (
        <ServiceCenterPanel
          machine={machine}
          movement={openMovement}
          tasks={tasks.filter((task) => task.MovementID === openMovement.MovementID)}
          customers={customers}
          engineers={engineers.filter(isEngineerActive).map((engineer) => ({ id: engineer.EngineerID, name: engineer.EngineerName }))}
          currentEngineerId={session?.user.engineerId ?? ""}
          isAdmin={userIsAdmin}
        />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            {machineTickets.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {machineTickets.map((ticket) => (
                  <li key={ticket.TicketID}>
                    <Link href={`/tickets/${ticket.TicketID}`} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-fg">{ticket.TicketTitle}</span>
                        <span className="block text-xs text-fg-3">
                          {ticket.ServiceType} · {formatDate(ticket.TicketDate)}
                        </span>
                      </span>
                      <StatusBadge status={ticket.TicketStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-3">No tickets yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>PMS schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {machinePms.length ? (
              <ul className="flex max-h-96 flex-col divide-y divide-line overflow-y-auto">
                {machinePms.map((pms, index) => (
                  <li key={pms.PMSID} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-sm text-fg">
                      No. {pms.PMSNumber || index + 1} <span className="text-fg-3">· {formatDate(pms.DueDate)}</span>
                    </span>
                    {pms.Status === "Completed" ? (
                      <StatusDot tone="green">Done</StatusDot>
                    ) : pms.DueDate < today ? (
                      <StatusDot tone="red">Overdue</StatusDot>
                    ) : (
                      <StatusDot tone="grey">Scheduled</StatusDot>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-3">No PMS scheduled</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contracts</CardTitle>
          </CardHeader>
          <CardContent>
            {machineContracts.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {machineContracts.map((contract) => {
                  const status = contractLifecycleStatus(contract);
                  return (
                    <li key={contract.ContractID} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block text-sm text-fg">{contract.ContractType}</span>
                        <span className="block text-xs text-fg-3">
                          {formatDate(contract.ContractStart)} to {formatDate(contract.ContractEnd)}
                        </span>
                      </span>
                      <StatusDot tone={status === "Active" ? "green" : "grey"}>{status}</StatusDot>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-fg-3">Covered by warranty only</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Repair history</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {pastMovements.length ? (
              pastMovements.map((movement) => (
                <div key={movement.MovementID}>
                  <p className="mb-2 text-xs text-fg-3">Service center visit, {formatDate(movement.ReceivedAt)}</p>
                  <RepairLog entries={movementLog(movement, tasks.filter((task) => task.MovementID === movement.MovementID))} />
                </div>
              ))
            ) : (
              <p className="text-sm text-fg-3">{openMovement ? "This is its first visit" : "Never been to the service center"}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
