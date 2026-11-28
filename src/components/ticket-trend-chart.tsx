"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { day: string; opened: number; closed: number };

export function TicketTrendChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
        <CartesianGrid stroke="rgb(17 24 39 / 0.06)" vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "#6b7487", fontSize: 12 }} interval="preserveStartEnd" />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#6b7487", fontSize: 12 }} />
        <Tooltip
          cursor={{ stroke: "rgb(17 24 39 / 0.12)" }}
          contentStyle={{ borderRadius: 10, border: "1px solid rgb(17 24 39 / 0.08)", fontSize: 12, boxShadow: "0 8px 24px rgb(0 0 0 / 0.06)" }}
        />
        <Line type="monotone" dataKey="opened" name="Opened" stroke="#19445b" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        <Line type="monotone" dataKey="closed" name="Closed" stroke="#2dd4bf" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
