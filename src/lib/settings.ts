import "server-only";

import { dataService } from "@/lib/turso/service";

export const settingKeys = {
  smsEnabled: "sms.enabled",
  smsBreakdown: "sms.breakdown",
  smsPms: "sms.pms",
} as const;

export type SettingKey = (typeof settingKeys)[keyof typeof settingKeys];

// SMS stays off until an admin turns it on; the per-event switches default to on.
const defaults: Record<SettingKey, boolean> = {
  "sms.enabled": false,
  "sms.breakdown": true,
  "sms.pms": true,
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

export function isSettingKey(value: string): value is SettingKey {
  return Object.values(settingKeys).includes(value as SettingKey);
}
