import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { deviceStatuses } from "@/lib/constants";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { sanitizeReportDetails } from "@/lib/report-details";
import { serviceReportFilename } from "@/lib/service-report-pdf";
import { reportMethods } from "@/lib/settings";
import { buildServiceReportPdf, closeTicketWithReport } from "@/lib/ticket-lifecycle";
import { dataService } from "@/lib/turso/service";
import { compactId } from "@/lib/utils";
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
  if (!(await reportMethods()).digital) {
    return NextResponse.json({ error: "Digital service reports are turned off in Settings. Upload the report instead." }, { status: 400 });
  }
  if (await dataService.serviceReportForTicket(ticketId)) {
    return NextResponse.json({ error: "A service report already exists for this ticket" }, { status: 409 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const workDone = text(body.WorkDone, 2000);
  const deviceStatus = text(body.DeviceStatus, 40) as DeviceStatus;
  const customerName = text(body.CustomerName, 120);
  const signature = String(body.CustomerSignature ?? "");
  const engineerSignature = String(body.EngineerSignature ?? "");
  const details = sanitizeReportDetails(body.Details);
  const isSignature = (value: string) => value.startsWith("data:image/png;base64,") && value.length <= MAX_SIGNATURE_LENGTH;

  if (workDone.length < 3) return NextResponse.json({ error: "Describe the work done" }, { status: 400 });
  if (!deviceStatuses.includes(deviceStatus)) return NextResponse.json({ error: "Choose the condition after service" }, { status: 400 });
  if (deviceStatus === "Others" && !details.conditionOther) return NextResponse.json({ error: "Describe the condition after service" }, { status: 400 });
  if (!isSignature(engineerSignature)) return NextResponse.json({ error: "The engineer's signature is required" }, { status: 400 });
  if (!customerName) return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
  if (!isSignature(signature)) return NextResponse.json({ error: "Customer signature is required" }, { status: 400 });

  const engineers = await dataService.engineers();
  const engineer = engineers.find((item) => item.EngineerID === ticket.AssignedEngineer);
  const report: ServiceReport = {
    ReportID: compactId("SR"),
    ReportNo: "",
    TicketID: ticket.TicketID,
    CustomerID: ticket.CustomerID,
    InstallationID: ticket.InstallationID || ticket.MachineID,
    EngineerID: ticket.AssignedEngineer,
    EngineerName: engineer?.EngineerName || session.user.name || "",
    WorkDone: workDone,
    PartsReplaced: details.parts.map((part) => part.name).join(", ").slice(0, 500),
    DeviceStatus: deviceStatus,
    CustomerName: customerName,
    CustomerDesignation: text(body.CustomerDesignation, 120),
    CustomerSignature: signature,
    Method: "Digital",
    EngineerSignature: engineerSignature,
    Details: JSON.stringify(details),
    EmailTo: "",
    EmailStatus: "",
    EmailError: "",
    EmailSentAt: "",
    CreatedAt: new Date().toISOString(),
  };
  const { email } = await closeTicketWithReport(
    report,
    ticket,
    { name: session.user.name ?? "Engineer", role: session.user.role },
    { remarks: text(body.EngineerRemarks, 1000), resolution: workDone, logRemarks: `Service report ${report.ReportID} created. Device: ${deviceStatus}.` },
  );
  return NextResponse.json({ reportId: report.ReportID, reportNo: report.ReportNo, email }, { status: 201 });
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
  if (report.Method === "Upload") return NextResponse.json({ error: "This report was uploaded as files. Open them from the ticket." }, { status: 404 });

  const { pdf } = await buildServiceReportPdf(report, ticket);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${serviceReportFilename(report)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
