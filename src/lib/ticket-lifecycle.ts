import "server-only";

import { escapeHtml, sendEmail, splitEmails } from "@/lib/email";
import { notifyAdminsTicketClosed } from "@/lib/push-notifications";
import { formatReportNo } from "@/lib/report-details";
import { serviceReportFilename, serviceReportPdf } from "@/lib/service-report-pdf";
import { orgDetails } from "@/lib/settings";
import { breakdownSmsText, sendEventSms } from "@/lib/sms";
import { dataService } from "@/lib/turso/service";
import { compactId, todayKey } from "@/lib/utils";
import type { ServiceReport, Ticket, UserRole } from "@/types/service";

async function ticketContext(ticket: Ticket) {
  const [customers, machines, engineers] = await Promise.all([
    dataService.customers(),
    dataService.machines(),
    dataService.engineers(),
  ]);
  const machineId = ticket.MachineID || ticket.InstallationID;
  return {
    customer: customers.find((item) => item.CustomerID === ticket.CustomerID),
    machine: machines.find((item) => item.MachineID === machineId || item.InstallationID === machineId),
    engineer: engineers.find((item) => item.EngineerID === ticket.AssignedEngineer),
  };
}

/** Runs once when a ticket moves to Closed: PMS completion, follow-up call, admin push. */
export async function afterTicketClosed(ticket: Ticket, actor: { name: string; role?: UserRole }) {
  const { customer, machine, engineer } = await ticketContext(ticket);
  const closedAt = new Date().toISOString();

  if (ticket.PMSID) {
    await dataService.updatePMSSchedule(ticket.PMSID, {
      Status: "Completed",
      CompletionDate: ticket.CompletionDate || closedAt.slice(0, 10),
      TicketID: ticket.TicketID,
      AssignedEngineer: ticket.AssignedEngineer,
    });
  }

  if (!(await dataService.followupForTicket(ticket.TicketID))) {
    await dataService.createFollowup({
      FollowupID: compactId("FUP"),
      TicketID: ticket.TicketID,
      CustomerID: ticket.CustomerID,
      CustomerName: customer?.NameOfCustomer || ticket.NameOfCustomer || "",
      ContactPerson: customer?.ContactPerson ?? "",
      Phone: customer?.Phone ?? "",
      Device: [machine?.Brand, machine?.Model || machine?.DeviceName].filter(Boolean).join(" ") || ticket.Model || "",
      SerialNumber: machine?.SerialNumber ?? "",
      ServiceType: ticket.ServiceType,
      EngineerName: engineer?.EngineerName ?? "",
      ClosedAt: closedAt,
      Status: "Pending",
      DoneBy: "",
      DoneAt: "",
      CreatedAt: closedAt,
    });
  }

  if (actor.role !== "Admin") {
    await notifyAdminsTicketClosed(ticket, actor.name).catch((error) => console.warn("Close push failed", error));
  }
}

/** A closed ticket set back to Pending puts its PMS row back on the schedule. */
export async function afterTicketReopened(ticket: Ticket) {
  if (!ticket.PMSID) return;
  await dataService.updatePMSSchedule(ticket.PMSID, {
    Status: "Scheduled",
    CompletionDate: "",
    TicketID: ticket.TicketID,
    AssignedEngineer: ticket.AssignedEngineer,
  });
}

export async function sendBreakdownSms(ticket: Ticket) {
  const { customer, machine } = await ticketContext(ticket);
  await sendEventSms("Breakdown", customer?.Phone, breakdownSmsText(machine));
}

/**
 * Saves a service report (digital or uploaded), closes the ticket, logs it, runs the close side effects and emails
 * the report to the institution. The report row must already be complete; files, if any, are stored by the caller.
 */
export async function closeTicketWithReport(
  report: ServiceReport,
  ticket: Ticket,
  actor: { name: string; role?: UserRole },
  options: { remarks: string; resolution: string; logRemarks: string },
) {
  await dataService.createServiceReport(report);
  const now = new Date().toISOString();
  const closed = await dataService.updateTicket(ticket.TicketID, {
    TicketStatus: "Closed",
    CompletionDate: todayKey(),
    Resolution: options.resolution,
    ...(options.remarks ? { EngineerRemarks: options.remarks } : {}),
  });
  await dataService.createTicketLog({
    LogID: compactId("LOG"),
    TicketID: ticket.TicketID,
    UpdatedBy: actor.name,
    UpdateDate: now,
    Status: "Closed",
    Remarks: options.logRemarks,
    AttachmentURL: "",
    Latitude: closed.Latitude,
    Longitude: closed.Longitude,
  });
  await afterTicketClosed(closed, actor);
  const email = await emailServiceReport(report, closed);
  return { closed, email };
}

/** The files to attach when emailing a report: the generated PDF, or the uploaded photos and PDFs. */
async function reportAttachments(report: ServiceReport, ticket: Ticket) {
  if (report.Method === "Upload") {
    const files = await dataService.reportFiles(ticket.TicketID);
    const attachments = [];
    for (const file of files) {
      const content = await dataService.reportFileContent(file);
      if (content) attachments.push({ filename: file.FileName, content });
    }
    if (!attachments.length) throw new Error("The uploaded report files could not be read");
    return attachments;
  }
  const { pdf } = await buildServiceReportPdf(report, ticket);
  return [{ filename: serviceReportFilename(report), content: pdf }];
}

export async function buildServiceReportPdf(report: ServiceReport, ticket: Ticket) {
  const [context, organization] = await Promise.all([ticketContext(ticket), orgDetails()]);
  return { pdf: await serviceReportPdf({ report, ticket, organization, ...context }), ...context };
}

/** Emails the report PDF to the institution and records the outcome on the report. Never throws. */
export async function emailServiceReport(report: ServiceReport, ticket: Ticket) {
  let recipients: string[] = [];
  try {
    const [{ customer, machine }, organization] = await Promise.all([ticketContext(ticket), orgDetails()]);
    recipients = splitEmails(customer?.Email);
    if (!recipients.length) {
      await dataService.updateServiceReport(report.ReportID, { EmailStatus: "Skipped", EmailError: "No email on the institution", EmailTo: "" });
      return { status: "Skipped" as const, error: "No email address on this institution" };
    }

    const device = [machine?.Brand, machine?.Model || machine?.DeviceName].filter(Boolean).join(" ");
    const subject = `Service report No. ${formatReportNo(report.ReportNo, report.ReportID)} - ${device || ticket.TicketTitle}`;
    const lines = [
      `Dear ${customer?.ContactPerson || customer?.NameOfCustomer || "Sir/Madam"},`,
      "",
      `Please find attached the service report for ${device || "your equipment"}${machine?.SerialNumber ? ` (S.N. ${machine.SerialNumber})` : ""}.`,
      "",
      `Service type: ${ticket.ServiceType}`,
      `Condition after service: ${report.DeviceStatus}`,
      `Engineer: ${report.EngineerName}`,
      "",
      "Regards,",
      organization.name,
      ...[organization.phone && `Tel: ${organization.phone}`, organization.email, organization.website].filter((item): item is string => Boolean(item)),
    ];
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#111827">${lines
      .map((item) => (item ? `<p style="margin:0">${escapeHtml(item)}</p>` : "<br>"))
      .join("")}</div>`;

    const sent = await sendEmail({
      to: recipients,
      subject,
      text: lines.join("\n"),
      html,
      attachments: await reportAttachments(report, ticket),
    });
    await dataService.updateServiceReport(report.ReportID, {
      EmailStatus: "Sent",
      EmailError: "",
      EmailTo: sent.testMode ? `${sent.deliveredTo.join(", ")} (test mode, for ${recipients.join(", ")})` : recipients.join(", "),
      EmailSentAt: new Date().toISOString(),
    });
    return { status: "Sent" as const, recipients };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email failed";
    await dataService
      .updateServiceReport(report.ReportID, { EmailStatus: "Failed", EmailError: message.slice(0, 300), EmailTo: recipients.join(", ") })
      .catch(() => undefined);
    return { status: "Failed" as const, error: message };
  }
}
