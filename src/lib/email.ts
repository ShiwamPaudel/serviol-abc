import "server-only";

type Attachment = { filename: string; content: Buffer };

type EmailInput = {
  to: string[];
  subject: string;
  text: string;
  html?: string;
  attachments?: Attachment[];
};

export function splitEmails(value?: string) {
  return Array.from(
    new Set(
      String(value ?? "")
        .split(/[,;\s]+/)
        .map((item) => item.trim().toLowerCase())
        .filter((item) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item)),
    ),
  );
}

export function emailConfigStatus() {
  const missing = ["RESEND_API_KEY", "EMAIL_FROM"].filter((name) => !process.env[name]);
  return { configured: missing.length === 0, missing };
}

export async function sendEmail(input: EmailInput) {
  const config = emailConfigStatus();
  if (!config.configured) throw new Error(`Email not configured: ${config.missing.join(", ")}`);
  if (!input.to.length) throw new Error("No recipient email address");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      reply_to: process.env.EMAIL_REPLY_TO || undefined,
      attachments: input.attachments?.map((file) => ({
        filename: file.filename,
        content: file.content.toString("base64"),
      })),
    }),
  });
  const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (!response.ok) throw new Error(data.message || data.name || `Resend returned ${response.status}`);
  return { id: data.id ?? "" };
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}
