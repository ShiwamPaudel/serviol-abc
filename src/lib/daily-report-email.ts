import "server-only";

import { attendanceReportData, dateForReportLabel, validReportDate } from "@/lib/attendance";
import { ORG_NAME } from "@/lib/brand";
import { dailyReportPdf } from "@/lib/daily-report-pdf";
import { emailConfigStatus, sendEmail, splitEmails } from "@/lib/email";

export function dailyReportEmailConfigStatus() {
  const email = emailConfigStatus();
  const missing = [...email.missing, ...(process.env.REPORT_EMAIL_TO ? [] : ["REPORT_EMAIL_TO"])];
  return { configured: missing.length === 0, missing };
}

export async function sendDailyReportEmail(dateInput?: string) {
  const date = validReportDate(dateInput);
  const label = dateForReportLabel(date);
  const report = await attendanceReportData();
  const pdf = await dailyReportPdf({ date, engineers: report.engineers, events: report.events });
  const recipients = splitEmails(process.env.REPORT_EMAIL_TO);
  const filename = `service-daily-report-${date}.pdf`;

  const result = await sendEmail({
    to: recipients,
    subject: `Service daily report (${label}) - ${ORG_NAME}`,
    text: `Please find the service department's daily report for ${label} attached.\n\n${ORG_NAME}`,
    attachments: [{ filename, content: pdf }],
  });

  return { date, recipients, id: result.id, attachment: filename };
}
