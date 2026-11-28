"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { day: string; opened: number; closed: number };

export function TicketTrendChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
        {/* Theme tokens from globals.css, so the chart follows light and dark mode. */}
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "var(--fg-3)", fontSize: 12 }} interval="preserveStartEnd" />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--fg-3)", fontSize: 12 }} />
        <Tooltip
          cursor={{ stroke: "var(--line-strong)" }}
          contentStyle={{ borderRadius: 10, border: "1px solid var(--line-strong)", background: "var(--surface)", color: "var(--fg)", fontSize: 12, boxShadow: "0 8px 24px rgb(0 0 0 / 0.12)" }}
          labelStyle={{ color: "var(--fg)" }}
        />
        <Line type="monotone" dataKey="opened" name="Opened" stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        <Line type="monotone" dataKey="closed" name="Closed" stroke="var(--chart-2)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
