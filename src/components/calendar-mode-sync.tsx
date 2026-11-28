"use client";

import { setCalendarMode, type CalendarMode } from "@/lib/calendar-mode";

/**
 * Applies the organisation's calendar (AD or BS) in the browser. It renders before the page content in the
 * app shell, so client components format dates the same way the server did and hydration matches.
 */
export function CalendarModeSync({ mode }: { mode: CalendarMode }) {
  setCalendarMode(mode);
  return null;
}
