import "server-only";

import PDFDocument from "pdfkit/js/pdfkit.standalone.js";
import { ORG_NAME } from "@/lib/brand";
import { PDF_LOGO_PNG, PDF_LOGO_RATIO } from "@/lib/pdf-logo";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { Customer, Engineer, Machine, ServiceReport, Ticket } from "@/types/service";

export type ServiceReportContext = {
  report: ServiceReport;
  ticket: Ticket;
  customer?: Customer;
  machine?: Machine;
  engineer?: Engineer;
};

const ink = "#111827";
const muted = "#6b7487";
const line = "#e3e6eb";
const navy = "#19445b";
const margin = 44;
const pageWidth = 595.28;
const contentWidth = pageWidth - margin * 2;

export function serviceReportFilename(report: ServiceReport) {
  return `${report.ReportID}.pdf`;
}

export async function serviceReportPdf({ report, ticket, customer, machine, engineer }: ServiceReportContext) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: margin, left: margin, right: margin, bottom: margin },
    info: { Title: `Service report ${report.ReportID}`, Author: ORG_NAME, Subject: ticket.TicketTitle },
  });
  const chunks: Buffer[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header
    const logoWidth = 120;
    doc.image(PDF_LOGO_PNG, margin, margin, { width: logoWidth, height: logoWidth * PDF_LOGO_RATIO });
    doc.font("Helvetica").fontSize(9).fillColor(muted).text(ORG_NAME, margin, margin + 4, { width: contentWidth, align: "right" });
    doc.font("Helvetica-Bold").fontSize(16).fillColor(ink).text("Service report", margin, margin + 18, { width: contentWidth, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(muted).text(`${report.ReportID}  ·  ${formatDateTime(report.CreatedAt)}`, margin, margin + 38, {
      width: contentWidth,
      align: "right",
    });

    let y = margin + 64;
    doc.moveTo(margin, y).lineTo(pageWidth - margin, y).lineWidth(1).strokeColor(navy).stroke();
    y += 16;

    const half = (contentWidth - 24) / 2;

    function field(label: string, value: string, x: number, top: number, width: number) {
      doc.font("Helvetica").fontSize(8.5).fillColor(muted).text(label, x, top, { width });
      doc.font("Helvetica").fontSize(10).fillColor(ink).text(value || "-", x, top + 12, { width });
      return doc.y - top + 8;
    }

    function section(title: string) {
      doc.font("Helvetica-Bold").fontSize(10.5).fillColor(navy).text(title, margin, y);
      y = doc.y + 6;
    }

    function rows(pairs: [string, string][]) {
      for (let index = 0; index < pairs.length; index += 2) {
        const left = pairs[index];
        const right = pairs[index + 1];
        const leftHeight = field(left[0], left[1], margin, y, half);
        const rightHeight = right ? field(right[0], right[1], margin + half + 24, y, half) : 0;
        y += Math.max(leftHeight, rightHeight);
      }
      y += 6;
    }

    function block(title: string, text: string) {
      section(title);
      doc.font("Helvetica").fontSize(10).fillColor(ink).text(text || "-", margin, y, { width: contentWidth, lineGap: 2 });
      y = doc.y + 14;
    }

    section("Institution");
    rows([
      ["Name", customer?.NameOfCustomer || ticket.NameOfCustomer || ""],
      ["Department", machine?.Department || ""],
      ["Address", [customer?.Address, customer?.District, customer?.Province].filter(Boolean).join(", ")],
      ["Contact", [customer?.ContactPerson, customer?.Phone].filter(Boolean).join(", ")],
    ]);

    section("Equipment");
    rows([
      ["Device", [machine?.Brand, machine?.Model || machine?.DeviceName].filter(Boolean).join(" ")],
      ["Serial number", machine?.SerialNumber || ""],
      ["Coverage", machine?.ContractType || ticket.ContractType || ""],
      ["Warranty until", machine?.WarrantyExpiry ? formatDate(machine.WarrantyExpiry) : ""],
    ]);

    section("Service");
    rows([
      ["Ticket", ticket.TicketID],
      ["Service type", ticket.ServiceType],
      ["Reported on", formatDate(ticket.TicketDate)],
      ["Engineer", engineer?.EngineerName || report.EngineerName],
    ]);

    block("Problem reported", ticket.ProblemDescription);
    block("Work done", report.WorkDone);
    block("Parts replaced", report.PartsReplaced || "None");

    section("Device status after service");
    doc.font("Helvetica-Bold").fontSize(11).fillColor(ink).text(report.DeviceStatus || "-", margin, y);
    y = doc.y + 18;

    // Acknowledgement: keep the signature block together on one page.
    if (y > 841.89 - margin - 140) {
      doc.addPage();
      y = margin;
    }
    section("Customer acknowledgement");
    const signature = report.CustomerSignature.startsWith("data:image/png;base64,") ? report.CustomerSignature : undefined;
    const boxTop = y;
    doc.roundedRect(margin, boxTop, half, 86, 6).lineWidth(0.75).strokeColor(line).stroke();
    if (signature) doc.image(signature, margin + 10, boxTop + 8, { fit: [half - 20, 70], align: "center", valign: "center" });
    field("Name", report.CustomerName, margin + half + 24, boxTop, half);
    field("Designation", report.CustomerDesignation, margin + half + 24, boxTop + 34, half);
    doc.font("Helvetica").fontSize(8.5).fillColor(muted).text("Signature", margin, boxTop + 92);

    // Writing inside the bottom margin would otherwise make pdfkit start a new page.
    doc.page.margins.bottom = 0;
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(muted)
      .text(`Generated by Serviol for ${ORG_NAME}`, margin, 841.89 - margin - 10, { width: contentWidth, align: "center", lineBreak: false });

    doc.end();
  });
}
