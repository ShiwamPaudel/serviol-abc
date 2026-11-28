import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/auth";
import { EmptyState, PageHeader } from "@/components/page";
import { TicketList } from "@/components/ticket-card";
import { TicketTrendChart } from "@/components/ticket-trend-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDashboardMetrics, joinTicketsWithRelations } from "@/lib/data";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import { formatDate, todayKey } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

function shiftKey(key: string, days: number) {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dayLabel(key: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
}

export default async function DashboardPage() {
  const session = await auth();
  const role = session?.user.role;
  const managing = canViewAll(role);
  const [metrics, followups] = await Promise.all([
    getDashboardMetrics(role, session?.user.engineerId),
    managing ? dataService.followups() : Promise.resolve([]),
  ]);
  const { tickets, pmsSchedule, engineers, contracts } = metrics;
  const today = todayKey();
  const monthStart = `${today.slice(0, 8)}01`;
  const lastMonthStart = shiftKey(monthStart, -1).slice(0, 8) + "01";
  const weekAhead = shiftKey(today, 7);

  const open = tickets.filter((ticket) => ticket.TicketStatus !== "Closed");
  const closedOn = (from: string, to: string) =>
    tickets.filter((ticket) => ticket.TicketStatus === "Closed" && ticket.CompletionDate >= from && ticket.CompletionDate < to).length;
  const closedThisMonth = closedOn(monthStart, shiftKey(today, 1));
  const closedLastMonth = closedOn(lastMonthStart, monthStart);
  const pendingPms = pmsSchedule.filter((pms) => pms.Status !== "Completed");
  const pmsOverdue = pendingPms.filter((pms) => pms.DueDate && pms.DueDate < today).length;
  const pmsThisWeek = pendingPms.filter((pms) => pms.DueDate >= today && pms.DueDate <= weekAhead).length;
  const followupsPending = followups.filter((item) => item.Status !== "Done").length;
  const awaitingAcceptance = open.filter((ticket) => !ticket.TicketAcceptedAt).length;

  const trend = Array.from({ length: 14 }, (_, index) => {
    const key = shiftKey(today, index - 13);
    return {
      day: dayLabel(key),
      opened: tickets.filter((ticket) => (ticket.TicketDate || ticket.Date) === key).length,
      closed: tickets.filter((ticket) => ticket.TicketStatus === "Closed" && ticket.CompletionDate === key).length,
    };
  });

  const ageBuckets = [
    { label: "Today to 2 days", min: 0, max: 2 },
    { label: "3 to 7 days", min: 3, max: 7 },
    { label: "8 to 14 days", min: 8, max: 14 },
    { label: "Over 14 days", min: 15, max: Infinity },
  ].map((bucket) => ({
    label: bucket.label,
    value: open.filter((ticket) => {
      const opened = ticket.TicketDate || ticket.Date;
      if (!opened) return false;
      const age = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${opened}T00:00:00Z`)) / 86_400_000);
      return age >= bucket.min && age <= bucket.max;
    }).length,
  }));

  const serviceMix = Object.entries(
    tickets.reduce<Record<string, number>>((counts, ticket) => {
      counts[ticket.ServiceType] = (counts[ticket.ServiceType] ?? 0) + 1;
      return counts;
    }, {}),
  )
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const workload = engineers
    .map((engineer) => ({
      label: engineer.EngineerName,
      value: open.filter((ticket) => ticket.AssignedEngineer === engineer.EngineerID).length,
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const contractsEnding = contracts
    .filter((contract) => contract.ContractEnd >= today && contract.ContractEnd <= shiftKey(today, 60))
    .sort((a, b) => a.ContractEnd.localeCompare(b.ContractEnd))
    .slice(0, 5);

  const recent = joinTicketsWithRelations(metrics)
    .sort((a, b) => (b.LastUpdated || "").localeCompare(a.LastUpdated || ""))
    .slice(0, 6);

  const stats = managing
    ? [
        { label: "Pending tickets", value: open.length, note: `${awaitingAcceptance} not yet accepted`, href: "/tickets?status=Pending" },
        { label: "Closed this month", value: closedThisMonth, note: `${closedLastMonth} last month`, href: "/tickets?status=Closed" },
        { label: "PMS due this week", value: pmsThisWeek, note: `${pmsOverdue} overdue`, href: "/pms" },
        { label: "Follow-ups pending", value: followupsPending, note: "Calls after closure", href: "/followups" },
      ]
    : [
        { label: "My pending tickets", value: open.length, note: `${awaitingAcceptance} to accept`, href: "/tickets" },
        { label: "Closed this month", value: closedThisMonth, note: `${closedLastMonth} last month`, href: "/tickets?status=Closed" },
        { label: "My PMS this week", value: pmsThisWeek, note: `${pmsOverdue} overdue`, href: "/planner" },
        { label: "Awaiting acceptance", value: awaitingAcceptance, note: "Open the ticket to accept", href: "/tickets" },
      ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        eyebrow={formatDate(today)}
        actions={
          isAdmin(role) ? (
            <Button asChild>
              <Link href="/tickets/new">
                <Plus />
                New ticket
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-xl border border-line bg-surface p-4 transition-colors duration-150 hover:border-line-strong sm:p-5"
          >
            <p className="text-sm text-fg-3">{stat.label}</p>
            <p className="mt-2 text-[28px] font-medium leading-none tabular text-fg">{stat.value}</p>
            <p className="mt-2 text-xs text-fg-3">{stat.note}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Tickets, last 14 days</CardTitle>
            <div className="flex items-center gap-4 text-xs text-fg-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full bg-brand" aria-hidden />
                Opened
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full bg-signal" aria-hidden />
                Closed
              </span>
            </div>
          </CardHeader>
          <CardContent className="h-72">
            <TicketTrendChart data={trend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Open ticket age</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList items={ageBuckets} empty="No open tickets" />
          </CardContent>
        </Card>
      </div>

      {managing ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Service mix</CardTitle>
            </CardHeader>
            <CardContent>
              <BarList items={serviceMix} empty="No tickets yet" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Open tickets by engineer</CardTitle>
            </CardHeader>
            <CardContent>
              <BarList items={workload} empty="No open assignments" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Contracts ending in 60 days</CardTitle>
            </CardHeader>
            <CardContent>
              {contractsEnding.length ? (
                <ul className="flex flex-col divide-y divide-line">
                  {contractsEnding.map((contract) => (
                    <li key={contract.ContractID} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0">
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-fg">{contract.NameOfCustomer}</span>
                        <span className="block truncate text-xs text-fg-3">
                          {contract.ContractType} · {contract.Model}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs tabular text-fg-2">{formatDate(contract.ContractEnd)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-3">Nothing ending soon</p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-medium text-fg">Recently updated</h2>
          <Link href="/tickets" className="text-sm text-fg-3 hover:text-fg">
            All tickets
          </Link>
        </div>
        {recent.length ? <TicketList tickets={recent} /> : <EmptyState title="No tickets yet" />}
      </section>
    </div>
  );
}

function BarList({ items, empty }: { items: { label: string; value: number }[]; empty: string }) {
  const max = Math.max(...items.map((item) => item.value), 1);
  if (!items.some((item) => item.value > 0)) return <p className="text-sm text-fg-3">{empty}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-fg-2">{item.label}</span>
            <span className="tabular text-fg">{item.value}</span>
          </div>
          <div className="mt-1.5 h-1 rounded-full bg-raised">
            <div className="h-1 rounded-full bg-brand/70" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
