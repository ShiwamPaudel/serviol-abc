import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/utils";
import type { TicketWithRelations } from "@/types/service";

export function TicketList({ tickets }: { tickets: TicketWithRelations[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {tickets.map((ticket) => (
        <li key={ticket.TicketID}>
          <TicketRow ticket={ticket} />
        </li>
      ))}
    </ul>
  );
}

export function TicketRow({ ticket }: { ticket: TicketWithRelations }) {
  const device = [ticket.machine?.Brand, ticket.machine?.Model || ticket.Model].filter(Boolean).join(" ");
  const meta = [ticket.customer?.NameOfCustomer || ticket.NameOfCustomer, device, ticket.machine?.SerialNumber].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/tickets/${ticket.TicketID}`}
      className="grid gap-1.5 px-4 py-3.5 transition-colors duration-150 hover:bg-raised/60 md:grid-cols-[minmax(0,1fr)_180px_112px_88px] md:items-center md:gap-4 md:px-5"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-fg">{ticket.TicketTitle}</p>
        <p className="mt-0.5 truncate text-xs text-fg-3">{meta || "Machine not linked"}</p>
      </div>
      <p className="hidden truncate text-sm text-fg-2 md:block">{ticket.engineer?.EngineerName ?? "Unassigned"}</p>
      <p className="hidden text-sm tabular text-fg-2 md:block">{formatDate(ticket.VisitDate || ticket.TicketDate)}</p>
      <div className="flex items-center gap-3 md:justify-end">
        <StatusBadge status={ticket.TicketStatus} />
        <span className="truncate text-xs text-fg-3 md:hidden">
          {ticket.engineer?.EngineerName ?? "Unassigned"} · {formatDate(ticket.VisitDate || ticket.TicketDate)}
        </span>
      </div>
    </Link>
  );
}
