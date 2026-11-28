import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { deviceStatuses } from "@/lib/constants";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { serviceReportFilename } from "@/lib/service-report-pdf";
import { afterTicketClosed, buildServiceReportPdf, emailServiceReport } from "@/lib/ticket-lifecycle";
import { dataService } from "@/lib/turso/service";
import { compactId, todayKey } from "@/lib/utils";
import type { DeviceStatus, ServiceReport } from "@/types/service";

export const runtime = "nodejs";

const MAX_SIGNATURE_LENGTH = 400_000;
const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

/** Creates the digital service report, closes the ticket and emails the PDF to the institution. */
export async function POST(request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ticketId } = await params;
  const ticket = await dataService.ticket(ticketId);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const isAssignee = session.user.role === "Engineer" && session.user.engineerId === ticket.AssignedEngineer;
  if (!isAdmin(session.user.role) && !isAssignee) {
    return NextResponse.json({ error: "Only the assigned engineer or an admin can create this report" }, { status: 403 });
  }
  if (ticket.TicketStatus === "Closed") return NextResponse.json({ error: "This ticket is already closed" }, { status: 400 });
  if (await dataService.serviceReportForTicket(ticketId)) {
    return NextResponse.json({ error: "A service report already exists for this ticket" }, { status: 409 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const workDone = text(body.WorkDone, 2000);
  const deviceStatus = text(body.DeviceStatus, 40) as DeviceStatus;
  const customerName = text(body.CustomerName, 120);
  const signature = String(body.CustomerSignature ?? "");

  if (workDone.length < 3) return NextResponse.json({ error: "Describe the work done" }, { status: 400 });
  if (!deviceStatuses.includes(deviceStatus)) return NextResponse.json({ error: "Choose the device status" }, { status: 400 });
  if (!customerName) return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
  if (!signature.startsWith("data:image/png;base64,") || signature.length > MAX_SIGNATURE_LENGTH) {
    return NextResponse.json({ error: "Customer signature is required" }, { status: 400 });
  }

  const engineers = await dataService.engineers();
  const engineer = engineers.find((item) => item.EngineerID === ticket.AssignedEngineer);
  const now = new Date().toISOString();
  const report: ServiceReport = {
    ReportID: compactId("SR"),
    TicketID: ticket.TicketID,
    CustomerID: ticket.CustomerID,
    InstallationID: ticket.InstallationID || ticket.MachineID,
    EngineerID: ticket.AssignedEngineer,
    EngineerName: engineer?.EngineerName || session.user.name || "",
    WorkDone: workDone,
    PartsReplaced: text(body.PartsReplaced, 500),
    DeviceStatus: deviceStatus,
    CustomerName: customerName,
    CustomerDesignation: text(body.CustomerDesignation, 120),
    CustomerSignature: signature,
    EmailTo: "",
    EmailStatus: "",
    EmailError: "",
    EmailSentAt: "",
    CreatedAt: now,
  };
  await dataService.createServiceReport(report);

  const remarks = text(body.EngineerRemarks, 1000);
  const closed = await dataService.updateTicket(ticketId, {
    TicketStatus: "Closed",
    CompletionDate: todayKey(),
    Resolution: workDone,
    ...(remarks ? { EngineerRemarks: remarks } : {}),
  });
  await dataService.createTicketLog({
    LogID: compactId("LOG"),
    TicketID: ticketId,
    UpdatedBy: session.user.name ?? "Engineer",
    UpdateDate: now,
    Status: "Closed",
    Remarks: `Service report ${report.ReportID} created. Device: ${deviceStatus}.`,
    AttachmentURL: "",
    Latitude: closed.Latitude,
    Longitude: closed.Longitude,
  });
  await afterTicketClosed(closed, { name: session.user.name ?? "Engineer", role: session.user.role });
  const email = await emailServiceReport(report, closed);

  return NextResponse.json({ reportId: report.ReportID, email }, { status: 201 });
}

/** Downloads the report PDF. */
export async function GET(_request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ticketId } = await params;
  const ticket = await dataService.ticket(ticketId);
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canViewAll(session.user.role) && session.user.engineerId !== ticket.AssignedEngineer) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const report = await dataService.serviceReportForTicket(ticketId);
  if (!report) return NextResponse.json({ error: "No service report for this ticket" }, { status: 404 });

  const { pdf } = await buildServiceReportPdf(report, ticket);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${serviceReportFilename(report)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
