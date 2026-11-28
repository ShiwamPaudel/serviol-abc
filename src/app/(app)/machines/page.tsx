import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/auth";
import { FilterField, FilterSummary, FilterToolbar } from "@/components/filter-toolbar";
import { LiveFilterForm } from "@/components/live-filter-form";
import { EmptyState, PageHeader, StatusDot } from "@/components/page";
import { ContractBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isAdmin } from "@/lib/permissions";
import { SERVICE_CENTER_STATUS } from "@/lib/service-center";
import { dataService } from "@/lib/turso/service";
import { formatDate, todayKey } from "@/lib/utils";

export const metadata = { title: "Machines" };

export default async function MachinesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const params = await searchParams;
  const session = await auth();
  const query = (params.q ?? "").trim().toLowerCase();
  const [customers, machines, tickets, pmsSchedule] = await Promise.all([
    dataService.customers(),
    dataService.machines(),
    dataService.tickets(),
    dataService.pmsSchedule(),
  ]);
  const today = todayKey();
  const openTickets = new Map<string, number>();
  for (const ticket of tickets) {
    if (ticket.TicketStatus === "Closed") continue;
    const id = ticket.MachineID || ticket.InstallationID || "";
    openTickets.set(id, (openTickets.get(id) ?? 0) + 1);
  }
  const nextPms = new Map<string, string>();
  for (const pms of pmsSchedule) {
    if (pms.Status === "Completed" || pms.DueDate < today) continue;
    const current = nextPms.get(pms.MachineID);
    if (!current || pms.DueDate < current) nextPms.set(pms.MachineID, pms.DueDate);
  }
  const customerById = new Map(customers.map((customer) => [customer.CustomerID, customer]));

  const filtered = machines.filter((machine) => {
    if (!query) return true;
    const customer = customerById.get(machine.CustomerID);
    return [customer?.NameOfCustomer, customer?.District, machine.Department, machine.Brand, machine.Model, machine.SerialNumber, machine.ContractType]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  const groups = customers
    .map((customer) => ({ customer, machines: filtered.filter((machine) => machine.CustomerID === customer.CustomerID) }))
    .filter((group) => group.machines.length);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Machines"
        actions={
          isAdmin(session?.user.role) ? (
            <>
              <Button asChild variant="secondary">
                <Link href="/customers/new">New institution</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/device-models/new">New model</Link>
              </Button>
              <Button asChild>
                <Link href="/machines/new">
                  <Plus />
                  New installation
                </Link>
              </Button>
            </>
          ) : null
        }
      />

      <LiveFilterForm>
        <FilterToolbar summary={<FilterSummary>{filtered.length} of {machines.length} machines</FilterSummary>}>
          <FilterField label="Search" className="sm:min-w-80 sm:flex-1">
            <Input className="h-9" name="q" placeholder="Institution, model, serial" defaultValue={params.q ?? ""} />
          </FilterField>
        </FilterToolbar>
      </LiveFilterForm>

      {groups.map(({ customer, machines: group }) => (
        <section key={customer.CustomerID} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
            <h2 className="text-[15px] font-medium text-fg">{customer.NameOfCustomer}</h2>
            <p className="text-xs text-fg-3">
              {[customer.District, customer.Phone, `${group.length} machine${group.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {group.map((machine) => {
              const open = openTickets.get(machine.MachineID) ?? 0;
              const next = nextPms.get(machine.MachineID);
              return (
                <li key={machine.MachineID}>
                  <Link
                    href={`/machines/${machine.MachineID}`}
                    className="grid gap-2 px-4 py-3.5 transition-colors duration-150 hover:bg-raised/60 md:grid-cols-[minmax(0,1fr)_150px_130px_110px] md:items-center md:gap-4 md:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {machine.ImageURL ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={machine.ImageURL} alt="" className="size-10 shrink-0 rounded-lg border border-line object-cover" />
                      ) : null}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">{[machine.Brand, machine.Model].filter(Boolean).join(" ") || "Unnamed device"}</p>
                        <p className="truncate font-mono text-xs text-fg-3">
                          {machine.SerialNumber || "No serial"}
                          {machine.Department ? <span className="font-sans"> · {machine.Department}</span> : null}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 md:contents">
                      <ContractBadge contract={machine.ContractType} />
                      <span className="text-xs text-fg-3 md:text-sm md:text-fg-2">{next ? `PMS ${formatDate(next)}` : "No PMS due"}</span>
                      <span className="md:text-right">
                        {machine.Status === SERVICE_CENTER_STATUS ? (
                          <StatusDot tone="amber">Service center</StatusDot>
                        ) : open ? (
                          <StatusDot tone="amber">{open} open</StatusDot>
                        ) : (
                          <StatusDot tone="grey">No open tickets</StatusDot>
                        )}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {!groups.length ? <EmptyState title={machines.length ? "No machines match this search" : "No machines yet"}>{!machines.length && isAdmin(session?.user.role) ? "Add an institution, a device model, then an installation." : undefined}</EmptyState> : null}
    </div>
  );
}
