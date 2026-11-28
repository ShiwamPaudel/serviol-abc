import "server-only";

import PDFDocument from "pdfkit/js/pdfkit.standalone.js";
import { APP_NAME } from "@/lib/brand";
import { deviceStatuses, serviceTypes } from "@/lib/constants";
import { PDF_LOGO_PNG, PDF_LOGO_RATIO } from "@/lib/pdf-logo";
import {
  accessoryOptions,
  formatAmount,
  formatReportNo,
  parseReportDetails,
  passFailOptions,
  powerSupplyOptions,
  reportTotals,
  yesNoOptions,
} from "@/lib/report-details";
import type { OrgDetails } from "@/lib/settings";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { Customer, Engineer, Machine, ServiceReport, Ticket } from "@/types/service";

export type ServiceReportContext = {
  report: ServiceReport;
  ticket: Ticket;
  organization: OrgDetails;
  customer?: Customer;
  machine?: Machine;
  engineer?: Engineer;
};

const ink = "#111827";
const muted = "#4b5563";
const rule = "#6b7280";
const navy = "#19445b";
const shade = "#f1f3f5";
const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 32;
const width = pageWidth - margin * 2;
const pad = 6;

export function serviceReportFilename(report: ServiceReport) {
  const number = formatReportNo(report.ReportNo);
  return number ? `Service-Report-${number}.pdf` : `${report.ReportID}.pdf`;
}

/** Coverage boxes on the form, and which one a machine's coverage ticks. */
const coverageOptions = ["Warranty", "AMC", "CMC", "RRC", "Out of warranty"] as const;
function coverageOption(contractType?: string) {
  if (contractType === "Under Warranty") return "Warranty";
  if (contractType === "Under AMC") return "AMC";
  if (contractType === "CMC") return "CMC";
  if (contractType === "RRC") return "RRC";
  if (contractType === "Out of Warranty") return "Out of warranty";
  return "";
}

export async function serviceReportPdf({ report, ticket, organization, customer, machine, engineer }: ServiceReportContext) {
  const details = parseReportDetails(report.Details);
  const reportNo = formatReportNo(report.ReportNo, report.ReportID);
  const doc = new PDFDocument({
    size: "A4",
    bufferPages: true,
    margins: { top: margin, left: margin, right: margin, bottom: 0 },
    info: { Title: `Service report ${reportNo}`, Author: organization.name, Subject: ticket.TicketTitle },
  });
  const chunks: Buffer[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // ---------- Drawing helpers ----------
    const font = (bold: boolean, size: number, color = ink) => doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size).fillColor(color);
    const textHeight = (value: string, w: number, size = 9, bold = false) => {
      font(bold, size);
      return doc.heightOfString(value || " ", { width: w, lineGap: 1.5 });
    };
    const box = (x: number, top: number, w: number, h: number, fill?: string) => {
      if (fill) doc.rect(x, top, w, h).fill(fill);
      doc.rect(x, top, w, h).lineWidth(0.6).strokeColor(rule).stroke();
    };
    const heading = (label: string, x: number, top: number, w: number) => {
      font(true, 8.5, navy).text(label.toUpperCase(), x + pad, top + pad, { width: w - pad * 2, characterSpacing: 0.3 });
      return top + pad + 13;
    };
    const checkbox = (x: number, top: number, label: string, checked: boolean) => {
      doc.rect(x, top + 0.5, 8, 8).lineWidth(0.6).strokeColor(ink).stroke();
      if (checked) {
        doc
          .moveTo(x + 1.6, top + 4.6)
          .lineTo(x + 3.4, top + 6.8)
          .lineTo(x + 6.6, top + 2)
          .lineWidth(1.2)
          .strokeColor(navy)
          .stroke();
      }
      font(checked, 8.5, ink).text(label, x + 12, top, { lineBreak: false });
      return x + 12 + doc.widthOfString(label) + 12;
    };
    const labelValue = (label: string, value: string, x: number, top: number, w: number) => {
      font(false, 8, muted).text(label, x, top, { width: w });
      font(false, 9, ink).text(value || "-", x, top + 10, { width: w, lineGap: 1.5 });
      return top + 10 + textHeight(value || "-", w) + 5;
    };
    const labelValueHeight = (value: string, w: number) => 10 + textHeight(value || "-", w) + 5;

    let y = margin;
    /** Starts a new page when the next block would not fit. */
    const ensure = (h: number) => {
      if (y + h > pageHeight - 36) {
        doc.addPage();
        y = margin;
      }
    };

    // ---------- Header: organisation details ----------
    const logoWidth = 138;
    doc.image(PDF_LOGO_PNG, margin, margin + 2, { width: logoWidth, height: logoWidth * PDF_LOGO_RATIO });
    const orgLines = [
      organization.address,
      organization.phone ? `Tel: ${organization.phone}` : "",
      organization.servicePhone ? `Service inquiries: ${organization.servicePhone}` : "",
      organization.email ? `Email: ${organization.email}` : "",
      organization.website ? `Website: ${organization.website}` : "",
    ].filter(Boolean);
    const orgX = margin + logoWidth + 20;
    const orgWidth = width - logoWidth - 20;
    font(true, 12, ink).text(organization.name, orgX, margin, { width: orgWidth, align: "right" });
    let orgY = doc.y + 2;
    for (const lineText of orgLines) {
      font(false, 8, muted).text(lineText, orgX, orgY, { width: orgWidth, align: "right" });
      orgY = doc.y + 0.5;
    }
    y = Math.max(margin + logoWidth * PDF_LOGO_RATIO, orgY) + 6;
    doc.moveTo(margin, y).lineTo(margin + width, y).lineWidth(1.4).strokeColor(navy).stroke();
    y += 6;

    // ---------- Title bar ----------
    box(margin, y, width, 24, shade);
    font(true, 11.5, ink).text("SERVICE REPORT", margin, y + 7, { width, align: "center", characterSpacing: 1 });
    font(true, 9.5, navy).text(`No. ${reportNo}`, margin + pad + 2, y + 8, { lineBreak: false });
    font(false, 8.5, muted).text(`Ticket ${ticket.TicketID}  ·  ${formatDate(report.CreatedAt)}`, margin, y + 8.5, { width: width - pad - 2, align: "right" });
    y += 24;

    // ---------- Row: customer | coverage ----------
    const leftW = 318;
    const rightW = width - leftW;
    {
      const address = [customer?.Address, customer?.District, customer?.Province].filter(Boolean).join(", ");
      const contact = [customer?.ContactPerson, customer?.Phone].filter(Boolean).join(", ");
      const name = customer?.NameOfCustomer || ticket.NameOfCustomer || "";
      const innerW = leftW - pad * 2;
      const leftH = 13 + pad + labelValueHeight(name, innerW) + labelValueHeight(address, innerW) + labelValueHeight(contact, innerW / 2) + pad;
      const h = Math.max(leftH, 100);
      ensure(h);
      box(margin, y, leftW, h);
      box(margin + leftW, y, rightW, h);

      let top = heading("Customer", margin, y, leftW);
      top = labelValue("Customer name", name, margin + pad, top, innerW);
      top = labelValue("Address", address, margin + pad, top, innerW);
      labelValue("Contact", contact, margin + pad, top, innerW / 2);
      labelValue("Department", machine?.Department || "", margin + pad + innerW / 2, top, innerW / 2);

      const rx = margin + leftW + pad;
      let rTop = heading("Coverage", margin + leftW, y, rightW);
      const ticked = coverageOption(machine?.ContractType || ticket.ContractType);
      coverageOptions.forEach((option, index) => {
        const col = index % 2;
        const row = Math.floor(index / 2);
        checkbox(rx + col * ((rightW - pad * 2) / 2), rTop + row * 15, option, option === ticked);
      });
      rTop += Math.ceil(coverageOptions.length / 2) * 15 + 4;
      const coverageEnd = ticked === "Warranty" || ticked === "Out of warranty" ? machine?.WarrantyExpiry : machine?.ContractEnd;
      labelValue(ticked === "Warranty" || ticked === "Out of warranty" ? "Warranty up to" : "Coverage up to", coverageEnd ? formatDate(coverageEnd) : "", rx, rTop, rightW - pad * 2);
      y += h;
    }

    // ---------- Row: instrument | nature of visit | timing ----------
    {
      const col1 = 200;
      const col2 = 170;
      const col3 = width - col1 - col2;
      const model = [machine?.Brand, machine?.Model || machine?.DeviceName || ticket.Model].filter(Boolean).join(" ");
      const response = ticket.TicketAcceptedAt ? formatDateTime(ticket.TicketAcceptedAt) : ticket.VisitDate ? formatDate(ticket.VisitDate) : "";
      const w1 = col1 - pad * 2;
      const w3 = col3 - pad * 2;
      const h = Math.max(
        13 + pad + serviceTypes.length * 13 + pad,
        13 + pad + labelValueHeight(model, w1) + labelValueHeight(machine?.SerialNumber || "", w1) + labelValueHeight(details.softwareVersion, w1) + pad,
        13 + pad + labelValueHeight(formatDate(ticket.TicketDate), w3) + labelValueHeight(response, w3) + labelValueHeight(details.workingHours, w3) + pad,
      );
      ensure(h);
      box(margin, y, col1, h);
      box(margin + col1, y, col2, h);
      box(margin + col1 + col2, y, col3, h);

      let top = heading("Instrument details", margin, y, col1);
      top = labelValue("Model", model, margin + pad, top, w1);
      top = labelValue("Serial number", machine?.SerialNumber || "", margin + pad, top, w1);
      labelValue("Software version", details.softwareVersion, margin + pad, top, w1);

      let vTop = heading("Nature of visit", margin + col1, y, col2);
      for (const type of serviceTypes) {
        checkbox(margin + col1 + pad, vTop, type, type === ticket.ServiceType);
        vTop += 13;
      }

      const x3 = margin + col1 + col2 + pad;
      let tTop = heading("Service", margin + col1 + col2, y, col3);
      tTop = labelValue("Call date", formatDate(ticket.TicketDate), x3, tTop, w3);
      tTop = labelValue("Response", response, x3, tTop, w3);
      labelValue("Working hours / days", details.workingHours, x3, tTop, w3);
      y += h;
    }

    // ---------- Row: pre-service check | physical condition ----------
    {
      const innerRight = rightW - pad * 2;
      const h = Math.max(13 + pad + 3 * 15 + pad, 13 + pad + textHeight(details.physicalCondition || "-", innerRight) + pad * 2);
      ensure(h);
      box(margin, y, leftW, h);
      box(margin + leftW, y, rightW, h);
      let top = heading("Pre-service check", margin, y, leftW);
      const labelW = 92;
      const line = (label: string, options: readonly string[], value: string, suffix = "") => {
        font(false, 8.5, muted).text(label, margin + pad, top, { width: labelW, lineBreak: false });
        let x = margin + pad + labelW;
        for (const option of options) x = checkbox(x, top, option, value === option);
        if (suffix) font(false, 8.5, ink).text(suffix, x, top, { lineBreak: false });
        top += 15;
      };
      line("Accessories", accessoryOptions, details.accessories);
      line("Power supply", powerSupplyOptions, details.powerSupply);
      line("Earthing", yesNoOptions, details.earthing, details.earthingVoltage ? `(${details.earthingVoltage} V)` : "(........ V)");

      const pTop = heading("Physical condition before servicing", margin + leftW, y, rightW);
      font(false, 9, ink).text(details.physicalCondition || "-", margin + leftW + pad, pTop, { width: innerRight, lineGap: 1.5 });
      y += h;
    }

    // ---------- Row: critical care | complaint and observation ----------
    {
      const innerRight = rightW - pad * 2;
      const complaint = ticket.ProblemDescription || "";
      const complaintH = textHeight(complaint || "-", innerRight) + (details.observation ? 12 + textHeight(details.observation, innerRight) : 0);
      const h = Math.max(13 + pad + 4 * 15 + pad, 13 + pad + complaintH + pad * 2);
      ensure(h);
      box(margin, y, leftW, h, shade);
      box(margin + leftW, y, rightW, h);
      let top = heading("Critical care only", margin, y, leftW);
      const labelW = 110;
      const passFail = (label: string, value: string) => {
        font(true, 8.5, ink).text(label, margin + pad, top, { width: labelW, lineBreak: false });
        let x = margin + pad + labelW;
        for (const option of passFailOptions) x = checkbox(x, top, option, details.criticalCare && value === option);
        top += 15;
      };
      const field = (label: string, value: string) => {
        font(true, 8.5, ink).text(label, margin + pad, top, { width: labelW, lineBreak: false });
        font(false, 8.5, ink).text(details.criticalCare && value ? value : "....................", margin + pad + labelW, top, { lineBreak: false });
        top += 15;
      };
      passFail("Device check", details.deviceCheck);
      field("System leakage (%)", details.leakage);
      passFail("Device calibration", details.calibration);
      field("Runtime", details.runtime);

      let cTop = heading("Nature of complaint and observation", margin + leftW, y, rightW);
      font(false, 9, ink).text(complaint || "-", margin + leftW + pad, cTop, { width: innerRight, lineGap: 1.5 });
      if (details.observation) {
        cTop = doc.y + 4;
        font(true, 8, muted).text("Observation", margin + leftW + pad, cTop, { width: innerRight });
        font(false, 9, ink).text(details.observation, margin + leftW + pad, doc.y + 1, { width: innerRight, lineGap: 1.5 });
      }
      y += h;
    }

    // ---------- Row: action taken ----------
    {
      const inner = width - pad * 2;
      const h = Math.max(13 + pad + textHeight(report.WorkDone || "-", inner) + pad * 2, 46);
      ensure(h);
      box(margin, y, width, h);
      const top = heading("Details of action taken", margin, y, width);
      font(false, 9, ink).text(report.WorkDone || "-", margin + pad, top, { width: inner, lineGap: 1.5 });
      y += h;
    }

    // ---------- Row: condition after service | parts and charges ----------
    {
      const condW = 190;
      const tableW = width - condW;
      const legacyStatus = report.DeviceStatus && !deviceStatuses.slice(0, 4).includes(report.DeviceStatus) ? report.DeviceStatus : "";
      const parts = details.parts.length ? details.parts : report.PartsReplaced ? [{ name: report.PartsReplaced, challanNo: "", cost: "" }] : [];
      const rows = Math.max(parts.length, 3);
      const rowH = 15;
      const cols = [26, tableW - 26 - 72 - 78, 72, 78];
      const h = Math.max(13 + pad + deviceStatuses.length * 14 + 14, rowH * (rows + 3));
      ensure(h);
      box(margin, y, condW, h);
      let top = heading("Condition after service", margin, y, condW);
      for (const status of deviceStatuses.slice(0, 4)) {
        checkbox(margin + pad, top, status, report.DeviceStatus === status);
        top += 14;
      }
      const other = report.DeviceStatus === "Others" ? details.conditionOther : legacyStatus;
      if (other) font(false, 8.5, ink).text(other, margin + pad + 12, top, { width: condW - pad * 2 - 12 });

      // Parts table
      const tx = margin + condW;
      const headers = ["S.No.", "Spare parts used / required", "Challan No.", "Cost (NRs.)"];
      let cx = tx;
      headers.forEach((header, index) => {
        box(cx, y, cols[index], rowH, shade);
        font(true, 7.8, ink).text(header, cx + 3, y + 4, { width: cols[index] - 6, lineBreak: false, ellipsis: true });
        cx += cols[index];
      });
      for (let index = 0; index < rows; index++) {
        const part = parts[index];
        const rowTop = y + rowH * (index + 1);
        const values = part ? [String(index + 1), part.name, part.challanNo, part.cost ? formatAmount(Number(part.cost)) : ""] : ["", "", "", ""];
        cx = tx;
        values.forEach((value, col) => {
          box(cx, rowTop, cols[col], rowH);
          font(false, 8.2, ink).text(value, cx + 3, rowTop + 4, { width: cols[col] - 6, lineBreak: false, ellipsis: true, align: col === 3 ? "right" : "left" });
          cx += cols[col];
        });
      }
      const totals = reportTotals(details);
      const labelW = cols[0] + cols[1] + cols[2];
      const summary: [string, string][] = [
        ["Service charges", details.serviceCharge ? formatAmount(totals.service) : ""],
        ["Total charges", totals.total ? formatAmount(totals.total) : ""],
      ];
      summary.forEach(([label, value], index) => {
        const rowTop = y + rowH * (rows + 1 + index);
        box(tx, rowTop, labelW, rowH, shade);
        box(tx + labelW, rowTop, cols[3], rowH);
        font(true, 8.2, ink).text(label, tx + 4, rowTop + 4, { lineBreak: false });
        font(index === 1, 8.2, ink).text(value, tx + labelW + 3, rowTop + 4, { width: cols[3] - 6, align: "right", lineBreak: false });
      });
      // Fill any space under the table so the row's border is continuous.
      const tableBottom = y + rowH * (rows + 3);
      if (tableBottom < y + h) box(tx, tableBottom, tableW, y + h - tableBottom);
      y += h;
    }

    // ---------- Row: engineer's remarks | customer's remarks ----------
    {
      const half = width / 2;
      const inner = half - pad * 2;
      const engineerRemarks = ticket.EngineerRemarks || "";
      const h = Math.max(13 + pad + Math.max(textHeight(engineerRemarks || "-", inner), textHeight(details.customerRemarks || "-", inner)) + pad * 2, 40);
      ensure(h);
      [
        ["Engineer's remarks", engineerRemarks],
        ["Customer's remarks", details.customerRemarks],
      ].forEach(([label, value], index) => {
        const x = margin + half * index;
        box(x, y, half, h);
        const top = heading(label, x, y, half);
        font(false, 9, ink).text(value || "-", x + pad, top, { width: inner, lineGap: 1.5 });
      });
      y += h;
    }

    // ---------- Row: technical person | customer ----------
    {
      const half = width / 2;
      const h = 96;
      ensure(h);
      box(margin, y, half, h);
      box(margin + half, y, half, h);
      const inner = half - pad * 2;
      const signature = (dataUrl: string, x: number, top: number) => {
        font(false, 8, muted).text("Sign", x, top);
        if (dataUrl.startsWith("data:image/png;base64,")) doc.image(dataUrl, x + 30, top - 8, { fit: [inner - 34, 36], valign: "center" });
        doc.moveTo(x + 30, top + 30).lineTo(x + inner, top + 30).lineWidth(0.4).strokeColor(rule).stroke();
      };

      let top = heading("Technical person", margin, y, half);
      top = labelValue("Name", engineer?.EngineerName || report.EngineerName, margin + pad, top, inner);
      signature(report.EngineerSignature, margin + pad, top + 2);
      if (organization.servicePhone) font(true, 8.5, ink).text(`Hotline: ${organization.servicePhone}`, margin + pad, y + h - pad - 11, { width: inner });

      const cx = margin + half + pad;
      let cTop = heading("Customer", margin + half, y, half);
      cTop = labelValue("Name", [report.CustomerName, report.CustomerDesignation].filter(Boolean).join(", "), cx, cTop, inner);
      signature(report.CustomerSignature, cx, cTop + 2);
      font(false, 8.5, ink).text(`Phone: ${details.customerPhone || "-"}`, cx, y + h - pad - 11, { width: inner });
      y += h;
    }

    // ---------- Footer on every page ----------
    const range = doc.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index++) {
      doc.switchToPage(index);
      font(false, 7.5, muted).text(
        `Service report No. ${reportNo} · Ticket ${ticket.TicketID} · Generated by ${APP_NAME} for ${organization.name}${range.count > 1 ? ` · Page ${index + 1} of ${range.count}` : ""}`,
        margin,
        pageHeight - 26,
        { width, align: "center", lineBreak: false },
      );
    }

    doc.end();
  });
}
