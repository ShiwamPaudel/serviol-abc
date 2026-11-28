"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export type TicketExportRow = {
  id: string;
  date: string;
  customer: string;
  device: string;
  serial: string;
  title: string;
  serviceType: string;
  contract: string;
  status: string;
  engineer: string;
  visitDate: string;
  completionDate: string;
};

const headers: [keyof TicketExportRow, string][] = [
  ["id", "Ticket"],
  ["date", "Date"],
  ["customer", "Institution"],
  ["device", "Device"],
  ["serial", "Serial number"],
  ["title", "Title"],
  ["serviceType", "Service type"],
  ["contract", "Coverage"],
  ["status", "Status"],
  ["engineer", "Engineer"],
  ["visitDate", "Visit date"],
  ["completionDate", "Completed"],
];

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function TicketExportButton({ rows }: { rows: TicketExportRow[] }) {
  function exportCsv() {
    const csv = [headers.map(([, label]) => label), ...rows.map((row) => headers.map(([key]) => row[key] ?? ""))]
      .map((line) => line.map(csvCell).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button type="button" variant="secondary" size="sm" onClick={exportCsv} disabled={!rows.length}>
      <Download />
      Export CSV
    </Button>
  );
}
