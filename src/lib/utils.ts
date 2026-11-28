import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { isNepaliCalendar } from "@/lib/calendar-mode";
import { adToBs, bsMonthNames, formatBs } from "@/lib/nepali-date";

export const APP_TIME_ZONE = "Asia/Kathmandu";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** The Bikram Sambat date of an instant, taken on the Nepal calendar day it falls on. */
function bsOf(date: Date) {
  return adToBs(todayKey(date));
}

const timeFormat = new Intl.DateTimeFormat("en", { timeZone: APP_TIME_ZONE, hour: "2-digit", minute: "2-digit" });

/** "28 Nov 2026", or "12 Mangsir 2083" when the Nepali calendar is on. */
export function formatDate(value?: string | Date | null) {
  if (!value) return "Not set";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  if (isNepaliCalendar()) {
    const bs = bsOf(date);
    if (bs) return formatBs(bs);
  }
  return new Intl.DateTimeFormat("en", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value?: string | Date | null) {
  if (!value) return "Not set";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  if (isNepaliCalendar()) {
    const bs = bsOf(date);
    if (bs) return `${formatBs(bs)}, ${timeFormat.format(date)}`;
  }
  return new Intl.DateTimeFormat("en", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Short day label for charts: "Nov 28", or "12 Man" in Nepali. `key` is YYYY-MM-DD. */
export function formatDayShort(key: string) {
  if (isNepaliCalendar()) {
    const bs = adToBs(key);
    if (bs) return `${bs.day} ${bsMonthNames[bs.month - 1].slice(0, 3)}`;
  }
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return key;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

/** Long date for report headers: "Saturday, November 28, 2026" or "Saturday, 12 Mangsir 2083". `key` is YYYY-MM-DD. */
export function formatDayLong(key: string, options: { weekday?: boolean } = {}) {
  const date = new Date(`${key}T00:00:00+05:45`);
  if (Number.isNaN(date.getTime())) return key;
  const weekday = options.weekday ? new Intl.DateTimeFormat("en-US", { timeZone: APP_TIME_ZONE, weekday: "long" }).format(date) : "";
  if (isNepaliCalendar()) {
    const bs = adToBs(key);
    if (bs) return `${weekday ? `${weekday}, ` : ""}${bs.day} ${bsMonthNames[bs.month - 1]} ${bs.year}`;
  }
  return new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    month: "long",
    day: "numeric",
    year: "numeric",
    ...(options.weekday ? { weekday: "long" as const } : {}),
  }).format(date);
}

export function minutesAgo(value?: string | null) {
  if (!value) return "No update";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes === 1) return "1 min ago";
  if (minutes < 60) return `${minutes} mins ago`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
}

export function compactId(prefix: string) {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const token = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${token}`;
}

export function uniqueCompactId(prefix: string, existingIds: Iterable<string>) {
  const existing = new Set(existingIds);
  let id = compactId(prefix);

  while (existing.has(id)) {
    id = compactId(prefix);
  }

  return id;
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

export function toDateInputValue(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Today's date in Nepal time as YYYY-MM-DD. */
export function todayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}
