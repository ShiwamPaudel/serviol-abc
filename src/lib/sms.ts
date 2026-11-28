import "server-only";

import { smsSettings } from "@/lib/settings";
import { dataService } from "@/lib/turso/service";
import { compactId, formatDate } from "@/lib/utils";
import type { Machine } from "@/types/service";

type SmsEvent = "Breakdown" | "PMS due" | "Test";

const DEFAULT_URL = "https://sms.aakashsms.com/sms/v3/send";

export function smsConfigStatus() {
  return { configured: Boolean(process.env.AAKASH_SMS_TOKEN), url: process.env.AAKASH_SMS_URL || DEFAULT_URL };
}

/** Aakash expects comma-separated 10-digit Nepali mobile numbers. */
export function normalizePhones(value?: string) {
  return Array.from(
    new Set(
      String(value ?? "")
        .split(/[,;/]+/)
        .map((item) => item.replace(/\D/g, "").replace(/^977/, ""))
        .filter((item) => /^9\d{9}$/.test(item)),
    ),
  );
}

function deviceName(machine?: Pick<Machine, "Brand" | "Model" | "DeviceName">) {
  return [machine?.Brand, machine?.Model || machine?.DeviceName].filter(Boolean).join(" ") || "your";
}

export function breakdownSmsText(machine?: Machine) {
  return `Breakdown of ${deviceName(machine)} device with S.N. ${machine?.SerialNumber || "-"} is recorded, our team shall visit as required.`;
}

export function pmsDueSmsText(machine: Machine | undefined, dueDate: string) {
  return `PMS of ${deviceName(machine)} with S.N. ${machine?.SerialNumber || "-"} is due on ${formatDate(dueDate)}. Our team shall visit as scheduled.`;
}

async function log(event: SmsEvent, recipient: string, message: string, status: "Sent" | "Failed" | "Skipped", response: string) {
  await dataService
    .createSmsLog({
      SmsLogID: compactId("SMS"),
      Event: event,
      Recipient: recipient,
      Message: message,
      Status: status,
      Response: response.slice(0, 500),
      CreatedAt: new Date().toISOString(),
    })
    .catch((error) => console.warn("SMS log failed", error));
}

async function deliver(event: SmsEvent, phones: string[], text: string) {
  const recipient = phones.join(",");
  const config = smsConfigStatus();
  if (!config.configured) {
    await log(event, recipient, text, "Skipped", "AAKASH_SMS_TOKEN is not set");
    return { ok: false, message: "SMS token is not configured" };
  }

  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ auth_token: process.env.AAKASH_SMS_TOKEN ?? "", to: recipient, text }),
    });
    const data = (await response.json().catch(() => null)) as { error?: boolean; message?: string } | null;
    const ok = response.ok && data?.error === false;
    const message = data?.message || `HTTP ${response.status}`;
    await log(event, recipient, text, ok ? "Sent" : "Failed", message);
    return { ok, message };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    await log(event, recipient, text, "Failed", message);
    return { ok: false, message };
  }
}

/** Sends an event SMS if SMS and that event are switched on. Never throws. */
export async function sendEventSms(event: Exclude<SmsEvent, "Test">, phone: string | undefined, text: string) {
  try {
    const settings = await smsSettings();
    const eventOn = event === "Breakdown" ? settings.breakdown : settings.pms;
    if (!settings.enabled || !eventOn) return;

    const phones = normalizePhones(phone);
    if (!phones.length) {
      await log(event, phone ?? "", text, "Skipped", "No valid mobile number on the institution");
      return;
    }
    await deliver(event, phones, text);
  } catch (error) {
    console.warn("SMS failed", error);
  }
}

export async function sendTestSms(phone: string) {
  const phones = normalizePhones(phone);
  if (!phones.length) return { ok: false, message: "Enter a 10-digit mobile number" };
  return deliver("Test", phones, "Test message from Serviol. SMS alerts are working.");
}
