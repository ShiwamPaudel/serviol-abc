import { dateConfigMap } from "nepali-date-converter";

/**
 * Bikram Sambat (BS) <-> Gregorian (AD) conversion on plain calendar dates.
 * Works on whole days only (no Date objects in local time), so the result never depends on the
 * server's or browser's time zone. Month lengths come from nepali-date-converter's table.
 */

export type BsDate = { year: number; month: number; day: number }; // month is 1-12

export const bsMonthNames = ["Baisakh", "Jestha", "Asar", "Shrawan", "Bhadra", "Asoj", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"];

const DAY_MS = 86_400_000;
/** BS 2000 Baisakh 1 is AD 1943-04-14. */
const EPOCH_DAY = Date.UTC(1943, 3, 14) / DAY_MS;

const years = Object.keys(dateConfigMap)
  .map(Number)
  .sort((a, b) => a - b);
export const BS_FIRST_YEAR = years[0];
export const BS_LAST_YEAR = years[years.length - 1];

const monthLengths = new Map<number, number[]>(years.map((year) => [year, Object.values(dateConfigMap[String(year)]).map(Number)]));
const yearStart = new Map<number, number>();
{
  let offset = 0;
  for (const year of years) {
    yearStart.set(year, offset);
    offset += monthLengths.get(year)!.reduce((sum, days) => sum + days, 0);
  }
}

export function bsMonthLength(year: number, month: number) {
  return monthLengths.get(year)?.[month - 1] ?? 0;
}

function parseIso(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return utc / DAY_MS;
}

/** "2026-11-28" -> { year: 2083, month: 8, day: 12 }, or null when outside the supported range. */
export function adToBs(iso: string): BsDate | null {
  const dayNumber = parseIso(iso);
  if (dayNumber === null) return null;
  let remaining = dayNumber - EPOCH_DAY;
  if (remaining < 0) return null;
  for (const year of years) {
    const lengths = monthLengths.get(year)!;
    const total = lengths.reduce((sum, days) => sum + days, 0);
    if (remaining >= total) {
      remaining -= total;
      continue;
    }
    for (let index = 0; index < 12; index++) {
      if (remaining < lengths[index]) return { year, month: index + 1, day: remaining + 1 };
      remaining -= lengths[index];
    }
  }
  return null;
}

/** { year: 2083, month: 8, day: 12 } -> "2026-11-28", or null when the BS date does not exist. */
export function bsToAd({ year, month, day }: BsDate): string | null {
  const lengths = monthLengths.get(year);
  if (!lengths || month < 1 || month > 12 || day < 1 || day > lengths[month - 1]) return null;
  let offset = yearStart.get(year)!;
  for (let index = 0; index < month - 1; index++) offset += lengths[index];
  const date = new Date((EPOCH_DAY + offset + day - 1) * DAY_MS);
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

export function formatBs(bs: BsDate, style: "long" | "short" = "long") {
  const month = bsMonthNames[bs.month - 1];
  return `${String(bs.day).padStart(2, "0")} ${style === "short" ? month.slice(0, 3) : month} ${bs.year}`;
}
