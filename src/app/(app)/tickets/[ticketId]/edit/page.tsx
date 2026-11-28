import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { BackButton } from "@/components/back-button";
import { PageHeader } from "@/components/page";
import { TicketForm } from "@/components/ticket-form";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export const metadata = { title: "Edit ticket" };

export default async function EditTicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  const session = await auth();
  if (!isAdmin(session?.user.role)) redirect(`/tickets/${ticketId}`);

  const [ticket, customers, machines, engineers] = await Promise.all([
    dataService.ticket(ticketId),
    dataService.customers(),
    dataService.machines(),
    dataService.engineers(),
  ]);
  if (!ticket) notFound();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Edit ticket" description={ticket.TicketTitle} actions={<BackButton fallback={`/tickets/${ticket.TicketID}`} />} />
      <TicketForm customers={customers} machines={machines} engineers={engineers} ticket={ticket} />
    </div>
  );
}
