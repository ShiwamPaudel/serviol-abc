import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { deviceStatuses } from "@/lib/constants";
import { isAdmin } from "@/lib/permissions";
import { isReportFileType, REPORT_UPLOAD_MAX_BYTES, REPORT_UPLOAD_MAX_FILES, reportFileTypes, type ReportFileType } from "@/lib/report-files";
import { reportMethods } from "@/lib/settings";
import { closeTicketWithReport } from "@/lib/ticket-lifecycle";
import { dataService } from "@/lib/turso/service";
import { compactId } from "@/lib/utils";
import type { DeviceStatus, ServiceReport } from "@/types/service";

export const runtime = "nodejs";

const text = (value: FormDataEntryValue | null, max: number) => String(value ?? "").trim().slice(0, max);

/** Checks the first bytes, so a file is only stored and served as the type it really is. */
function matchesType(bytes: Buffer, type: ReportFileType) {
  if (type === "application/pdf") return bytes.subarray(0, 5).toString("latin1") === "%PDF-";
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP";
}

/** Closes the ticket with photos or PDFs of a paper service report, and emails them to the institution. */
export async function POST(request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ticketId } = await params;
  const ticket = await dataService.ticket(ticketId);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const isAssignee = session.user.role === "Engineer" && session.user.engineerId === ticket.AssignedEngineer;
  if (!isAdmin(session.user.role) && !isAssignee) {
    return NextResponse.json({ error: "Only the assigned engineer or an admin can upload this report" }, { status: 403 });
  }
  if (ticket.TicketStatus === "Closed") return NextResponse.json({ error: "This ticket is already closed" }, { status: 400 });
  if (!(await reportMethods()).upload) {
    return NextResponse.json({ error: "Report uploads are turned off in Settings. Create the digital report instead." }, { status: 400 });
  }
  if (await dataService.serviceReportForTicket(ticketId)) {
    return NextResponse.json({ error: "A service report already exists for this ticket" }, { status: 409 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Could not read the upload" }, { status: 400 });

  const deviceStatus = text(form.get("DeviceStatus"), 40) as DeviceStatus;
  if (!deviceStatuses.includes(deviceStatus)) return NextResponse.json({ error: "Choose the condition after service" }, { status: 400 });

  const files = form.getAll("files").filter((entry): entry is File => typeof entry !== "string");
  if (!files.length) return NextResponse.json({ error: "Add at least one photo or PDF of the report" }, { status: 400 });
  if (files.length > REPORT_UPLOAD_MAX_FILES) return NextResponse.json({ error: `Upload at most ${REPORT_UPLOAD_MAX_FILES} files` }, { status: 400 });
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > REPORT_UPLOAD_MAX_BYTES) return NextResponse.json({ error: "The files are too large together. Keep them under 4 MB." }, { status: 400 });

  const reportId = compactId("SR");
  const prepared: { type: ReportFileType; bytes: Buffer; name: string }[] = [];
  for (const [index, file] of files.entries()) {
    if (!isReportFileType(file.type)) return NextResponse.json({ error: `${file.name} is not a JPG, PNG, WebP or PDF file` }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!bytes.length || !matchesType(bytes, file.type)) return NextResponse.json({ error: `${file.name} could not be read as ${reportFileTypes[file.type].toUpperCase()}` }, { status: 400 });
    prepared.push({ type: file.type, bytes, name: `${reportId}-${index + 1}.${reportFileTypes[file.type]}` });
  }

  const engineers = await dataService.engineers();
  const engineer = engineers.find((item) => item.EngineerID === ticket.AssignedEngineer);
  const now = new Date().toISOString();
  const summary = text(form.get("WorkDone"), 2000);

  // Files first: if storing one fails, the ticket stays open and nothing points at a half-saved report.
  for (const file of prepared) {
    await dataService.createReportFile(
      { FileID: compactId("RF"), ReportID: reportId, TicketID: ticket.TicketID, FileName: file.name, MimeType: file.type, Size: String(file.bytes.length), CreatedAt: now },
      file.bytes,
    );
  }

  const report: ServiceReport = {
    ReportID: reportId,
    ReportNo: "",
    TicketID: ticket.TicketID,
    CustomerID: ticket.CustomerID,
    InstallationID: ticket.InstallationID || ticket.MachineID,
    EngineerID: ticket.AssignedEngineer,
    EngineerName: engineer?.EngineerName || session.user.name || "",
    WorkDone: summary,
    PartsReplaced: "",
    DeviceStatus: deviceStatus,
    CustomerName: "",
    CustomerDesignation: "",
    CustomerSignature: "",
    Method: "Upload",
    EngineerSignature: "",
    Details: "",
    EmailTo: "",
    EmailStatus: "",
    EmailError: "",
    EmailSentAt: "",
    CreatedAt: now,
  };
  const { email } = await closeTicketWithReport(
    report,
    ticket,
    { name: session.user.name ?? "Engineer", role: session.user.role },
    {
      remarks: text(form.get("EngineerRemarks"), 1000),
      resolution: summary || "Service report uploaded",
      logRemarks: `Service report ${reportId} uploaded (${prepared.length} file${prepared.length === 1 ? "" : "s"}). Device: ${deviceStatus}.`,
    },
  );

  return NextResponse.json({ reportId, reportNo: report.ReportNo, files: prepared.length, email }, { status: 201 });
}
