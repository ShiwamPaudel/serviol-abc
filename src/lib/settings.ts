import "server-only";

import { cache } from "react";
import { ORG_NAME } from "@/lib/brand";
import { getCalendarMode, setCalendarMode, type CalendarMode } from "@/lib/calendar-mode";
import { dataService } from "@/lib/turso/service";

export const settingKeys = {
  smsEnabled: "sms.enabled",
  smsBreakdown: "sms.breakdown",
  smsPms: "sms.pms",
  calendarNepali: "calendar.nepali",
  reportDigital: "report.digital",
  reportUpload: "report.upload",
} as const;

export type SettingKey = (typeof settingKeys)[keyof typeof settingKeys];

// SMS stays off until an admin turns it on; the per-event switches default to on.
const defaults: Record<SettingKey, boolean> = {
  "sms.enabled": false,
  "sms.breakdown": true,
  "sms.pms": true,
  "calendar.nepali": false,
  // Both ways of closing with a report are on until an admin turns one off.
  "report.digital": true,
  "report.upload": true,
};

export async function smsSettings() {
  const stored = await dataService.settings();
  const read = (key: SettingKey) => (stored.has(key) ? stored.get(key) === "true" : defaults[key]);
  return {
    enabled: read(settingKeys.smsEnabled),
    breakdown: read(settingKeys.smsBreakdown),
    pms: read(settingKeys.smsPms),
  };
}

/** Organisation details printed at the top of every service report. Edited in Settings > Organization. */
export const orgKeys = {
  name: "org.name",
  address: "org.address",
  phone: "org.phone",
  servicePhone: "org.servicePhone",
  email: "org.email",
  website: "org.website",
} as const;

export type OrgDetails = Record<keyof typeof orgKeys, string>;

export async function orgDetails(): Promise<OrgDetails> {
  const stored = await dataService.settings();
  const read = (key: string) => (stored.get(key) ?? "").trim();
  return {
    name: read(orgKeys.name) || ORG_NAME,
    address: read(orgKeys.address),
    phone: read(orgKeys.phone),
    servicePhone: read(orgKeys.servicePhone),
    email: read(orgKeys.email),
    website: read(orgKeys.website),
  };
}

/** Which ways of submitting a service report are allowed. At least one is always on. */
export async function reportMethods() {
  const stored = await dataService.settings();
  const read = (key: SettingKey) => (stored.has(key) ? stored.get(key) === "true" : defaults[key]);
  const digital = read(settingKeys.reportDigital);
  const upload = read(settingKeys.reportUpload);
  // Never leave engineers with no way to close a ticket, even if the stored values were edited by hand.
  return digital || upload ? { digital, upload } : { digital: true, upload: false };
}

/**
 * Reads the calendar setting once per request and applies it, so formatDate() and friends show BS or AD.
 * Called from auth() and the cron routes. A failed read keeps the last known mode.
 */
export const loadCalendarMode = cache(async (): Promise<CalendarMode> => {
  try {
    const stored = await dataService.settings();
    const mode: CalendarMode = stored.get(settingKeys.calendarNepali) === "true" ? "BS" : "AD";
    setCalendarMode(mode);
    return mode;
  } catch {
    return getCalendarMode();
  }
});

export function isSettingKey(value: string): value is SettingKey {
  return Object.values(settingKeys).includes(value as SettingKey);
}
