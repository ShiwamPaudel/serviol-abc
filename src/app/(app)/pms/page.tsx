import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FilterField, FilterSummary, FilterToolbar } from "@/components/filter-toolbar";
import { LiveFilterForm } from "@/components/live-filter-form";
import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { canViewAll } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import type { PMSSchedule, Ticket } from "@/types/service";

type PMSRow = PMSSchedule & {
  due: Date;
  machineName: string;
  machineModel: string;
  machineSerial: string;
  department: string;
  customerName: string;
  engineerName: string;
  pmsNumber: string;
  ticket?: Ticket;
  displayStatus: string;
  isCompleted: boolean;
};

function parseDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function sameMonth(date: Date, reference: Date) {
  return date.getFullYear() === reference.getFullYear() && date.getMonth() === reference.getMonth();
}

function daysBetween(start: Date, end: Date) {
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  return Math.round((endDay - startDay) / 86400000);
}

function dueLabel(row: PMSRow, today: Date) {
  const days = daysBetween(today, row.due);
  if (days < 0) return `Overdue by ${Math.abs(days)} days`;
  if (days === 0) return "Today";
  return `In ${days} days`;
}

export default async function PMSPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await auth();
  if (!canViewAll(session?.user.role)) redirect("/dashboard");

  const params = await searchParams;
  const query = (params.q ?? "").trim().toLowerCase();
  const [pmsSchedule, machines, customers, engineers, tickets] = await Promise.all([
    dataService.pmsSchedule(),
    dataService.machines(),
    dataService.customers(),
    dataService.engineers(),
    dataService.tickets(),
  ]);
  const machineById = new Map(
    machines.flatMap((machine) =>
      [machine.MachineID, machine.InstallationID].filter(Boolean).map((id) => [id, machine] as const),
    ),
  );
  const customerById = new Map(customers.map((customer) => [customer.CustomerID, customer]));
  const engineerById = new Map(engineers.map((engineer) => [engineer.EngineerID, engineer]));
  const ticketById = new Map(tickets.map((ticket) => [ticket.TicketID, ticket]));
  const ticketByPmsId = new Map(tickets.filter((ticket) => ticket.PMSID).map((ticket) => [ticket.PMSID, ticket]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const rows: PMSRow[] = pmsSchedule
    .map((pms) => {
      const machine = machineById.get(pms.MachineID);
      const customer = customerById.get(pms.CustomerID);
      const engineer = engineerById.get(pms.AssignedEngineer);
      const ticket = pms.TicketID ? ticketById.get(pms.TicketID) : ticketByPmsId.get(pms.PMSID);
      const isCompleted = pms.Status === "Completed" || ticket?.TicketStatus === "Closed";

      return {
        ...pms,
        due: parseDate(pms.DueDate),
        machineName: machine?.DeviceName ?? "Machine not linked",
        machineModel: machine?.Model ?? "",
        machineSerial: machine?.SerialNumber ?? "",
        department: machine?.Department ?? customer?.Department ?? "",
        customerName: customer?.HospitalName ?? "Customer not linked",
        engineerName: engineer?.EngineerName ?? "Unassigned",
        pmsNumber: pms.PMSNumber || "",
        ticket,
        isCompleted,
        displayStatus: isCompleted ? "Done" : pms.Status,
      };
    })
    .sort((a, b) => a.due.getTime() - b.due.getTime());

  const pmsCounters = new Map<string, number>();
  for (const row of rows) {
    const next = (pmsCounters.get(row.MachineID) ?? 0) + 1;
    pmsCounters.set(row.MachineID, next);
    if (!row.pmsNumber) row.pmsNumber = String(next);
  }
  const rowsByMachine = rows.reduce<Map<string, PMSRow[]>>((grouped, row) => {
    const group = grouped.get(row.MachineID) ?? [];
    group.push(row);
    grouped.set(row.MachineID, group);
    return grouped;
  }, new Map());
  const filteredRows = query
    ? rows.filter((row) =>
        [
          row.customerName,
          row.machineName,
          row.machineModel,
          row.machineSerial,
          row.department,
          row.PMSID,
          row.pmsNumber,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query),
      )
    : rows;
  const filteredRowKeys = new Set(filteredRows.map((row) => row.PMSID));

  const activeRows = filteredRows.filter((row) => !row.isCompleted);
  const overdue = activeRows.filter((row) => row.due < today);
  const thisMonth = activeRows.filter((row) => sameMonth(row.due, today));
  const upcoming = activeRows.filter((row) => row.due >= today).slice(0, 8);
  const completedThisMonth = filteredRows.filter((row) => row.isCompleted && sameMonth(row.due, today));

  const plans = machines
    .map((machine) => {
      const machineRows = (rowsByMachine.get(machine.MachineID) ?? rowsByMachine.get(machine.InstallationID ?? "") ?? []).filter((row) =>
        filteredRowKeys.has(row.PMSID),
      );
      const nextRows = machineRows.filter((row) => !row.isCompleted && row.due >= today);
      const customer = customerById.get(machine.CustomerID);

      return {
        machine,
        customerName: customer?.HospitalName ?? "Customer not linked",
        department: machine.Department ?? customer?.Department ?? "",
        next: nextRows[0],
        monthRows: machineRows.filter((row) => sameMonth(row.due, today)),
        totalPending: machineRows.filter((row) => !row.isCompleted).length,
      };
    })
    .filter((plan) => plan.next || plan.monthRows.length)
    .sort((a, b) => {
      if (!a.next) return 1;
      if (!b.next) return -1;
      return a.next.due.getTime() - b.next.due.getTime();
    });

  const recentDone = filteredRows.filter((row) => row.isCompleted).slice(-8).reverse();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="PMS" description="Tickets are created automatically at 9:00 AM on each due date." />

      <LiveFilterForm>
        <FilterToolbar summary={<FilterSummary>{filteredRows.length} of {rows.length} scheduled</FilterSummary>}>
          <FilterField label="Search" className="sm:min-w-72 sm:flex-1">
            <Input className="h-9" name="q" placeholder="Institution, model, serial" defaultValue={params.q ?? ""} />
          </FilterField>
        </FilterToolbar>
      </LiveFilterForm>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric title="Due this month" value={thisMonth.length} />
        <Metric title="Upcoming" value={upcoming.length} />
        <Metric title="Overdue" value={overdue.length} />
        <Metric title="Done this month" value={completedThisMonth.length} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>This month</CardTitle>
          </CardHeader>
          <CardContent>
            {thisMonth.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {thisMonth.map((row) => (
                  <PmsRow key={row.PMSID} row={row} today={today} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-3">Nothing due this month</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Overdue and next up</CardTitle>
          </CardHeader>
          <CardContent>
            {[...overdue, ...upcoming].length ? (
              <ul className="flex flex-col divide-y divide-line">
                {[...overdue, ...upcoming].slice(0, 8).map((row) => (
                  <li key={row.PMSID} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-fg">{row.customerName}</span>
                      <span className="block truncate text-xs text-fg-3">{[row.machineModel || row.machineName, row.machineSerial].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-xs tabular text-fg-2">{formatDate(row.DueDate)}</span>
                      <span className={row.due < today ? "block text-xs text-negative" : "block text-xs text-fg-3"}>{dueLabel(row, today)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-3">Nothing pending</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>By machine</CardTitle>
        </CardHeader>
        <CardContent>
          {plans.length ? (
            <ul className="grid gap-x-8 md:grid-cols-2">
              {plans.map((plan) => (
                <li key={plan.machine.MachineID} className="flex items-center justify-between gap-3 border-b border-line py-2.5">
                  <Link href={"/machines/" + plan.machine.MachineID} className="min-w-0">
                    <span className="block truncate text-sm text-fg">{[plan.machine.Brand, plan.machine.Model].filter(Boolean).join(" ") || "Machine"}</span>
                    <span className="block truncate text-xs text-fg-3">{[plan.customerName, plan.machine.SerialNumber].filter(Boolean).join(" · ")}</span>
                  </Link>
                  <span className="shrink-0 text-right text-xs">
                    <span className="block tabular text-fg-2">{plan.next ? formatDate(plan.next.DueDate) : "None upcoming"}</span>
                    <span className="block text-fg-3">{plan.totalPending} remaining</span>
                  </span>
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
          <CardTitle>Recently completed</CardTitle>
        </CardHeader>
        <CardContent>
          {recentDone.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {recentDone.map((row) => (
                <PmsRow key={row.PMSID} row={row} today={today} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-3">None yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PmsRow({ row, today }: { row: PMSRow; today: Date }) {
  return (
    <li className="grid gap-2 py-3 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
      <div>
        <p className="text-sm tabular text-fg">{formatDate(row.isCompleted ? row.CompletionDate || row.DueDate : row.DueDate)}</p>
        <p className="text-xs text-fg-3">{row.isCompleted ? "No. " + row.pmsNumber : "No. " + row.pmsNumber + " · " + dueLabel(row, today)}</p>
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm text-fg">{row.customerName}</p>
        <p className="truncate text-xs text-fg-3">{[row.machineModel || row.machineName, row.machineSerial, row.engineerName].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex items-center gap-3 sm:justify-end">
        <StatusBadge status={row.displayStatus} />
        <PMSTicketLink ticketId={row.ticket?.TicketID} />
      </div>
    </li>
  );
}

function PMSTicketLink({ ticketId }: { ticketId?: string }) {
  if (!ticketId) return <span className="text-xs text-fg-3">Ticket on due date</span>;

  return (
    <Button asChild size="sm" variant="ghost">
      <Link href={`/tickets/${ticketId}`}>
        Open ticket
      </Link>
    </Button>
  );
}

function Metric({ title, value }: { title: string; value: number; icon?: unknown; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-fg-3">{title}</p>
      <p className="mt-2 text-[28px] font-medium leading-none tabular text-fg">{value}</p>
    </div>
  );
}
