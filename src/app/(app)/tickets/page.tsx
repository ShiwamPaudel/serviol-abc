import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/auth";
import { FilterField, FilterSummary, FilterToolbar } from "@/components/filter-toolbar";
import { LiveFilterForm } from "@/components/live-filter-form";
import { EmptyState, PageHeader } from "@/components/page";
import { TicketExportButton, type TicketExportRow } from "@/components/ticket-export-button";
import { TicketList } from "@/components/ticket-card";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { contractTypes, serviceTypes } from "@/lib/constants";
import { getTicketsWithRelations } from "@/lib/data";
import { engineerOptionLabel } from "@/lib/engineers";
import { isAdmin } from "@/lib/permissions";
import { activateDuePlannerTickets } from "@/lib/planner-tickets";
import { dataService } from "@/lib/turso/service";

export const metadata = { title: "Tickets" };

type Params = {
  q?: string;
  status?: string;
  serviceType?: string;
  contractType?: string;
  engineer?: string;
  dateFrom?: string;
  dateTo?: string;
};

export default async function TicketsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await auth();
  await activateDuePlannerTickets();
  const isEngineer = session?.user.role === "Engineer";
  const params = await searchParams;
  const status = params.status || (isEngineer ? "Pending" : "");
  const [tickets, engineers] = await Promise.all([
    getTicketsWithRelations(session?.user.role, session?.user.engineerId),
    isEngineer ? Promise.resolve([]) : dataService.engineers(),
  ]);

  const query = (params.q ?? "").trim().toLowerCase();
  const filtered = tickets
    .filter((ticket) => {
      const date = ticket.TicketDate || ticket.Date || ticket.VisitDate;
      const haystack = [
        ticket.TicketID,
        ticket.TicketTitle,
        ticket.customer?.NameOfCustomer,
        ticket.machine?.Model,
        ticket.machine?.SerialNumber,
        ticket.engineer?.EngineerName,
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!query || haystack.includes(query)) &&
        (!status || status === "All" || ticket.TicketStatus === status) &&
        (!params.serviceType || ticket.ServiceType === params.serviceType) &&
        (!params.contractType || ticket.ContractType === params.contractType) &&
        (!params.engineer || ticket.AssignedEngineer === params.engineer) &&
        (!params.dateFrom || date >= params.dateFrom) &&
        (!params.dateTo || date <= params.dateTo)
      );
    })
    .sort((a, b) => (b.TicketDate || b.LastUpdated || "").localeCompare(a.TicketDate || a.LastUpdated || ""));

  const exportRows: TicketExportRow[] = filtered.map((ticket) => ({
    id: ticket.TicketID,
    date: ticket.TicketDate || ticket.Date || "",
    customer: ticket.customer?.NameOfCustomer || ticket.NameOfCustomer || "",
    device: [ticket.machine?.Brand, ticket.machine?.Model || ticket.Model].filter(Boolean).join(" "),
    serial: ticket.machine?.SerialNumber ?? "",
    title: ticket.TicketTitle,
    serviceType: ticket.ServiceType,
    contract: ticket.ContractType,
    status: ticket.TicketStatus,
    engineer: ticket.engineer?.EngineerName ?? "",
    visitDate: ticket.VisitDate,
    completionDate: ticket.CompletionDate,
  }));
  const hasFilters = Boolean(query || params.serviceType || params.contractType || params.engineer || params.dateFrom || params.dateTo || params.status);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Tickets"
        actions={
          isAdmin(session?.user.role) ? (
            <Button asChild>
              <Link href="/tickets/new">
                <Plus />
                New ticket
              </Link>
            </Button>
          ) : null
        }
      />

      <LiveFilterForm>
        <FilterToolbar
          summary={<FilterSummary>{filtered.length} of {tickets.length}</FilterSummary>}
          actions={
            <>
              {hasFilters ? (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/tickets">Clear filters</Link>
                </Button>
              ) : null}
              <TicketExportButton rows={exportRows} />
            </>
          }
        >
          <FilterField label="Search" className="sm:min-w-64 sm:flex-1">
            <Input className="h-9" name="q" placeholder="Ticket, institution, serial" defaultValue={params.q} />
          </FilterField>
          <FilterField label="Status">
            <SelectNative name="status" defaultValue={status} className="h-9">
              {isEngineer ? <option value="Pending">Pending</option> : <option value="">All</option>}
              {isEngineer ? <option value="All">All</option> : <option value="Pending">Pending</option>}
              <option value="Closed">Closed</option>
            </SelectNative>
          </FilterField>
          {!isEngineer ? (
            <>
              <FilterField label="Engineer">
                <SelectNative name="engineer" defaultValue={params.engineer ?? ""} className="h-9">
                  <option value="">All</option>
                  {engineers.map((engineer) => (
                    <option key={engineer.EngineerID} value={engineer.EngineerID}>
                      {engineerOptionLabel(engineer)}
                    </option>
                  ))}
                </SelectNative>
              </FilterField>
              <FilterField label="Service type">
                <SelectNative name="serviceType" defaultValue={params.serviceType ?? ""} className="h-9">
                  <option value="">All</option>
                  {serviceTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </SelectNative>
              </FilterField>
              <FilterField label="Coverage">
                <SelectNative name="contractType" defaultValue={params.contractType ?? ""} className="h-9">
                  <option value="">All</option>
                  {contractTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </SelectNative>
              </FilterField>
            </>
          ) : null}
          <FilterField label="From">
            <DateInput className="h-9" name="dateFrom" defaultValue={params.dateFrom ?? ""} aria-label="From date" />
          </FilterField>
          <FilterField label="To">
            <DateInput className="h-9" name="dateTo" defaultValue={params.dateTo ?? ""} aria-label="To date" />
          </FilterField>
        </FilterToolbar>
      </LiveFilterForm>

      {filtered.length ? <TicketList tickets={filtered} /> : <EmptyState title="No tickets match these filters" />}
    </div>
  );
}
