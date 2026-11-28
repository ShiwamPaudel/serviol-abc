"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Input, fieldClass } from "@/components/ui/input";
import { isNepaliCalendar } from "@/lib/calendar-mode";
import { adToBs, BS_FIRST_YEAR, BS_LAST_YEAR, bsMonthLength, bsMonthNames, bsToAd, formatBs, type BsDate } from "@/lib/nepali-date";
import { cn, todayKey } from "@/lib/utils";

type DateInputProps = {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
};

/**
 * A date field that follows Settings > Calendar. Values in and out are always AD "YYYY-MM-DD", so forms and
 * the server never change; only what the user sees and picks is Bikram Sambat when the Nepali calendar is on.
 */
export function DateInput(props: DateInputProps) {
  if (!isNepaliCalendar()) {
    const { onChange, value, defaultValue, ...rest } = props;
    return (
      <Input
        type="date"
        {...rest}
        {...(value !== undefined ? { value } : { defaultValue })}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      />
    );
  }
  return <NepaliDateInput {...props} />;
}

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function weekdayOf(iso: string) {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

function parseTypedBs(text: string): string | null {
  const match = /^\s*(\d{4})[-/. ](\d{1,2})[-/. ](\d{1,2})\s*$/.exec(text);
  if (!match) return null;
  return bsToAd({ year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) });
}

function NepaliDateInput({ name, value, defaultValue, onChange, required, disabled, className, id, "aria-label": ariaLabel }: DateInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? "");
  const iso = (controlled ? value : inner) ?? "";
  const selected = iso ? adToBs(iso) : null;

  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [view, setView] = useState<{ year: number; month: number }>(() => {
    const base = selected ?? adToBs(todayKey())!;
    return { year: base.year, month: base.month };
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const lastEmitted = useRef(iso);

  // Native forms (like the live ticket filters) listen for change events; a hidden input never fires one itself.
  useEffect(() => {
    if (iso === lastEmitted.current) return;
    lastEmitted.current = iso;
    hiddenRef.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [iso]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open]);

  function commit(next: string) {
    if (!controlled) setInner(next);
    onChange?.(next);
    setText(null);
  }

  function openCalendar() {
    if (disabled) return;
    const base = selected ?? adToBs(todayKey())!;
    setView({ year: base.year, month: base.month });
    setOpen(true);
  }

  function shiftMonth(step: number) {
    setView(({ year, month }) => {
      let nextMonth = month + step;
      let nextYear = year;
      if (nextMonth < 1) [nextMonth, nextYear] = [12, year - 1];
      if (nextMonth > 12) [nextMonth, nextYear] = [1, year + 1];
      if (nextYear < BS_FIRST_YEAR || nextYear > BS_LAST_YEAR) return { year, month };
      return { year: nextYear, month: nextMonth };
    });
  }

  const firstIso = bsToAd({ year: view.year, month: view.month, day: 1 });
  const leading = firstIso ? weekdayOf(firstIso) : 0;
  const length = bsMonthLength(view.year, view.month);
  const today = adToBs(todayKey());
  const sameDay = (a: BsDate | null, day: number) => a?.year === view.year && a.month === view.month && a.day === day;
  const years = Array.from({ length: BS_LAST_YEAR - BS_FIRST_YEAR + 1 }, (_, index) => BS_FIRST_YEAR + index);

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={ariaLabel}
          role="combobox"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={`${inputId}-calendar`}
          disabled={disabled}
          required={required}
          placeholder="YYYY-MM-DD (BS)"
          value={text ?? (selected ? formatBs(selected) : "")}
          onFocus={openCalendar}
          onClick={() => (open ? undefined : openCalendar())}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => {
            if (text === null) return;
            if (!text.trim()) return commit("");
            const parsed = parseTypedBs(text);
            if (parsed) commit(parsed);
            else setText(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "Enter" && text !== null) {
              event.preventDefault();
              const parsed = parseTypedBs(text);
              if (parsed) {
                commit(parsed);
                setOpen(false);
              }
            }
          }}
          className={cn(fieldClass, "h-10 pr-9", className)}
        />
        <CalendarDays className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
      </div>
      {name ? <input ref={hiddenRef} type="hidden" name={name} value={iso} /> : <input ref={hiddenRef} type="hidden" value={iso} />}

      {open ? (
        <div
          id={`${inputId}-calendar`}
          role="dialog"
          aria-label="Choose a date (Bikram Sambat)"
          className="absolute left-0 top-full z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-3 shadow-lg"
          onMouseDown={(event) => {
            // Keep focus in the text field so typing still works after clicking in the calendar.
            if ((event.target as HTMLElement).tagName !== "SELECT") event.preventDefault();
          }}
        >
          <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => shiftMonth(-1)} className="grid size-8 place-items-center rounded-md text-fg-2 hover:bg-raised" aria-label="Previous month">
              <ChevronLeft className="size-4" />
            </button>
            <select
              value={view.month}
              onChange={(event) => setView((current) => ({ ...current, month: Number(event.target.value) }))}
              className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-1 text-sm font-medium text-fg hover:bg-raised"
              aria-label="Month"
            >
              {bsMonthNames.map((monthName, index) => (
                <option key={monthName} value={index + 1}>
                  {monthName}
                </option>
              ))}
            </select>
            <select
              value={view.year}
              onChange={(event) => setView((current) => ({ ...current, year: Number(event.target.value) }))}
              className="h-8 rounded-md bg-transparent px-1 text-sm font-medium tabular text-fg hover:bg-raised"
              aria-label="Year"
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => shiftMonth(1)} className="grid size-8 place-items-center rounded-md text-fg-2 hover:bg-raised" aria-label="Next month">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] text-fg-3">
            {weekdays.map((day) => (
              <span key={day} className={cn("py-1", day === "Sat" && "text-negative")}>
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: leading }, (_, index) => (
              <span key={`blank-${index}`} />
            ))}
            {Array.from({ length }, (_, index) => {
              const day = index + 1;
              const isSelected = sameDay(selected, day);
              const isToday = sameDay(today, day);
              const saturday = (leading + index) % 7 === 6;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    const next = bsToAd({ year: view.year, month: view.month, day });
                    if (next) commit(next);
                    setOpen(false);
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${day} ${bsMonthNames[view.month - 1]} ${view.year}`}
                  className={cn(
                    "h-8 rounded-md text-sm tabular",
                    isSelected ? "bg-brand font-medium text-white" : saturday ? "text-negative hover:bg-raised" : "text-fg hover:bg-raised",
                    isToday && !isSelected && "ring-1 ring-inset ring-line-strong",
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-xs">
            <button
              type="button"
              className="rounded px-2 py-1 text-fg-2 hover:bg-raised hover:text-fg"
              onClick={() => {
                commit(todayKey());
                setOpen(false);
              }}
            >
              Today
            </button>
            {iso ? <span className="text-fg-3 tabular">AD {iso}</span> : null}
            {!required && iso ? (
              <button
                type="button"
                className="rounded px-2 py-1 text-fg-2 hover:bg-raised hover:text-fg"
                onClick={() => {
                  commit("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
