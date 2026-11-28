import "server-only";

import { cache } from "react";
import { getCalendarMode, setCalendarMode, type CalendarMode } from "@/lib/calendar-mode";
import { dataService } from "@/lib/turso/service";

export const settingKeys = {
  smsEnabled: "sms.enabled",
  smsBreakdown: "sms.breakdown",
  smsPms: "sms.pms",
  calendarNepali: "calendar.nepali",
} as const;

export type SettingKey = (typeof settingKeys)[keyof typeof settingKeys];

// SMS stays off until an admin turns it on; the per-event switches default to on.
const defaults: Record<SettingKey, boolean> = {
  "sms.enabled": false,
  "sms.breakdown": true,
  "sms.pms": true,
  "calendar.nepali": false,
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
