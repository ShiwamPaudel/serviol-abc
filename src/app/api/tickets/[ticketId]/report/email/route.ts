import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { emailServiceReport } from "@/lib/ticket-lifecycle";
import { dataService } from "@/lib/turso/service";

export const runtime = "nodejs";

/** Sends the report email again, e.g. after the institution's email was added or fixed. */
export async function POST(_request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { ticketId } = await params;
  const [ticket, report] = await Promise.all([dataService.ticket(ticketId), dataService.serviceReportForTicket(ticketId)]);
  if (!ticket || !report) return NextResponse.json({ error: "No service report for this ticket" }, { status: 404 });

  const email = await emailServiceReport(report, ticket);
  return NextResponse.json({ email }, { status: email.status === "Sent" ? 200 : 400 });
}
