/**
 * The calendar every date is shown in: English (AD) or Nepali (BS). It is one organisation-wide setting
 * (Settings > Calendar), so a module-level value is safe to share between requests.
 *
 * - Server: `loadCalendarMode()` in src/lib/settings.ts refreshes it on every request (called from `auth()`
 *   and from the cron routes) before anything is formatted.
 * - Browser: <CalendarModeSync> in the app shell sets it before any client component renders.
 */
export type CalendarMode = "AD" | "BS";

let current: CalendarMode = "AD";

export function setCalendarMode(mode: CalendarMode) {
  current = mode;
}

export function getCalendarMode(): CalendarMode {
  return current;
}

export function isNepaliCalendar() {
  return current === "BS";
}
