"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Download, FileDown } from "lucide-react";
import { FilterField, FilterSummary, FilterToolbar, filterInputClass, filterSelectClass } from "@/components/filter-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { SelectNative } from "@/components/ui/select";
import { APP_TIME_ZONE, formatDate, toDateInputValue } from "@/lib/utils";

type AttendanceEngineer = {
  id: string;
  name: string;
  department?: string;
  resigned?: boolean;
};

type AttendanceEvent = {
  engineerId: string;
  date: string;
  sortAt?: string;
  type: "Ticket" | "Location" | "Leave" | "Service Center";
  detail: string;
};

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function dateRange(from: string, to: string) {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [];

  const days: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    days.push(toDateInputValue(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function weekdayOf(key: string) {
  const date = new Date(`${key}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(date);
}

function eventLabel(events: AttendanceEvent[]) {
  if (!events.length) return "-";
  return events.map((event) => eventDescription(event)).join("; ");
}

function eventTime(value?: string) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function eventTimeLabel(value?: string) {
  if (!value || !value.includes(":")) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function eventDescription(event: AttendanceEvent) {
  const time = eventTimeLabel(event.sortAt);
  return `${event.type} - ${event.detail}${time ? ` (${time})` : ""}`;
}

function actionClass(value: string) {
  if (value.toLowerCase() === "accepted") return "bg-accent-soft text-accent ring-accent/20";
  if (value.toLowerCase() === "closed") return "bg-positive/10 text-positive ring-positive/20";
  if (value === "In") return "bg-positive/10 text-positive ring-positive/20";
  if (value === "Out") return "bg-warning/10 text-warning ring-warning/20";
  return "bg-raised text-fg-2 ring-line";
}

function ActionText({ children }: { children: string }) {
  return <span className={`rounded px-1.5 py-0.5 font-semibold ring-1 ${actionClass(children)}`}>{children}</span>;
}

function EventDetail({ event }: { event: AttendanceEvent }) {
  if (event.type === "Ticket") {
    const match = event.detail.match(/^(.*)\s(accepted|closed)$/i);
    if (match) {
      const action = match[2].toLowerCase() === "closed" ? "Closed" : "Accepted";
      return (
        <>
          {match[1]} <ActionText>{action}</ActionText>
        </>
      );
    }
  }

  if (event.type === "Location") {
    const match = event.detail.match(/^(.*)\s-\s(In|Out)$/);
    if (match) {
      return (
        <>
          {match[1]} - <ActionText>{match[2]}</ActionText>
        </>
      );
    }
  }

  return <>{event.detail}</>;
}

export function AttendanceReport({
  engineers,
  events,
  defaultFrom,
  defaultTo,
  canChooseEngineer = false,
  canExportDailyPdf = false,
}: {
  engineers: AttendanceEngineer[];
  events: AttendanceEvent[];
  defaultFrom: string;
  defaultTo: string;
  canChooseEngineer?: boolean;
  canExportDailyPdf?: boolean;
}) {
  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [dailyReportDate, setDailyReportDate] = useState(defaultTo);
  const [engineerId, setEngineerId] = useState("");

  // A resigned engineer keeps their column for any range that still contains their work, and
  // drops out of ranges after they left instead of showing an empty column forever.
  const engineerIdsWithEvents = useMemo(() => {
    const ids = new Set<string>();
    events.forEach((event) => {
      if (event.date >= dateFrom && event.date <= dateTo) ids.add(event.engineerId);
    });
    return ids;
  }, [events, dateFrom, dateTo]);

  const visibleEngineers = useMemo(() => {
    const rostered = engineers.filter((engineer) => !engineer.resigned || engineerIdsWithEvents.has(engineer.id));
    return canChooseEngineer && engineerId ? rostered.filter((engineer) => engineer.id === engineerId) : rostered;
  }, [canChooseEngineer, engineerId, engineers, engineerIdsWithEvents]);

  const days = useMemo(() => dateRange(dateFrom, dateTo), [dateFrom, dateTo]);
  const eventsByCell = useMemo(() => {
    const map = new Map<string, AttendanceEvent[]>();
    events.forEach((event) => {
      const key = `${event.date}:${event.engineerId}`;
      map.set(key, [...(map.get(key) ?? []), event]);
    });
    map.forEach((cellEvents) => {
      cellEvents.sort((a, b) => eventTime(a.sortAt) - eventTime(b.sortAt));
    });
    return map;
  }, [events]);

  const presentCells = days.reduce(
    (count, date) =>
      count + visibleEngineers.filter((engineer) => (eventsByCell.get(`${date}:${engineer.id}`) ?? []).some((event) => event.type !== "Leave")).length,
    0,
  );
  const possibleCells = days.length * visibleEngineers.length;
  const attendancePercent = possibleCells ? Math.round((presentCells / possibleCells) * 100) : 0;

  function exportCsv() {
    const headers = ["Dates\\Engineer", ...visibleEngineers.map((engineer) => engineer.name)];
    const rows = days.map((date) => [
      formatDate(date),
      ...visibleEngineers.map((engineer) => eventLabel(eventsByCell.get(`${date}:${engineer.id}`) ?? [])),
    ]);
    const summary = [
      ["Range", `${formatDate(dateFrom)} to ${formatDate(dateTo)}`],
      ["Engineers", visibleEngineers.length],
      ["Present cells", presentCells],
      ["Attendance %", `${attendancePercent}%`],
      [],
    ];
    const csv = [...summary, headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-${dateFrom}-to-${dateTo}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportDailyPdf() {
    const url = `/api/reports/daily-pdf?date=${encodeURIComponent(dailyReportDate)}`;
    window.location.href = url;
  }

  return (
    <div className="space-y-5">
      <FilterToolbar
        summary={
          <>
            <FilterSummary>{days.length} days</FilterSummary>
            <FilterSummary>{visibleEngineers.length} engineers</FilterSummary>
          </>
        }
        actions={
          <>
            {canExportDailyPdf ? (
              <>
                <FilterField label="Daily Report" className="min-w-40">
                  <DateInput className={filterInputClass} value={dailyReportDate} onChange={setDailyReportDate} aria-label="Daily PDF date" />
                </FilterField>
                <Button type="button" variant="secondary" onClick={exportDailyPdf} disabled={!dailyReportDate}>
                  <FileDown className="size-4" />
                  Export Daily Report PDF
                </Button>
              </>
            ) : null}
            <Button type="button" variant="secondary" onClick={exportCsv} disabled={!days.length || !visibleEngineers.length}>
              <Download className="size-4" />
              Export CSV
            </Button>
          </>
        }
      >
        <FilterField label="From">
          <DateInput className={filterInputClass} value={dateFrom} onChange={setDateFrom} aria-label="Date from" />
        </FilterField>
        <FilterField label="To">
          <DateInput className={filterInputClass} value={dateTo} onChange={setDateTo} aria-label="Date to" />
        </FilterField>
        {canChooseEngineer ? (
          <FilterField label="Engineer" className="min-w-56">
            <SelectNative value={engineerId} onChange={(event) => setEngineerId(event.target.value)} className={filterSelectClass}>
              <option value="">All engineers</option>
              {engineers.map((engineer) => (
                <option key={engineer.id} value={engineer.id}>
                  {engineer.resigned ? `${engineer.name} (Resigned)` : engineer.name}
                </option>
              ))}
            </SelectNative>
          </FilterField>
        ) : null}
      </FilterToolbar>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-fg-3" />
            <p className="font-medium text-fg">Monthly Attendance Matrix</p>
          </div>
          <Badge variant="blue">
            {formatDate(dateFrom)} - {formatDate(dateTo)}
          </Badge>
        </div>
        <div className="overflow-auto">
          <table className="min-w-full border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr className="bg-raised text-xs text-fg-3">
                <th className="sticky left-0 z-10 min-w-36 border-b border-line bg-raised px-4 py-3 font-medium">
                  Dates\Engineer
                </th>
                {visibleEngineers.map((engineer) => (
                  <th key={engineer.id} className="min-w-72 border-b border-line px-4 py-3 font-medium">
                    {engineer.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((date) => (
                <tr key={date} className="align-top">
                  <td className="sticky left-0 z-10 whitespace-nowrap border-b border-line bg-surface px-4 py-3 font-medium text-fg">
                    {formatDate(date)}
                    <span className="block text-xs font-normal text-fg-3">{weekdayOf(date)}</span>
                  </td>
                  {visibleEngineers.map((engineer) => {
                    const cellEvents = eventsByCell.get(`${date}:${engineer.id}`) ?? [];
                    const isLeave = cellEvents.some((event) => event.type === "Leave");
                    const isPresent = cellEvents.some((event) => event.type !== "Leave");
                    return (
                      <td key={engineer.id} className="border-b border-line px-4 py-3">
                        {cellEvents.length ? (
                          <div className="space-y-2">
                            {isPresent ? <Badge variant="green">Present</Badge> : null}
                            {isLeave ? <Badge variant="blue">Leave</Badge> : null}
                            {cellEvents.map((event, index) => (
                              <p key={`${event.type}-${index}`} className="text-sm text-fg-2">
                                <span className="font-medium text-fg">{event.type}</span> - <EventDetail event={event} />
                                {eventTimeLabel(event.sortAt) ? ` (${eventTimeLabel(event.sortAt)})` : ""}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-fg-3">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!days.length || !visibleEngineers.length ? (
                <tr>
                  <td colSpan={Math.max(1, visibleEngineers.length + 1)} className="px-4 py-8 text-center text-sm text-fg-3">
                    No attendance rows match this filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
