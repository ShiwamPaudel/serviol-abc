import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/page";
import { PlannerCalendar } from "@/components/planner-calendar";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { activateDuePlannerTickets } from "@/lib/planner-tickets";
import { dataService } from "@/lib/turso/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Planner" };

export default async function PlannerPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  await activateDuePlannerTickets();
  const everyone = canViewAll(session.user.role);
  const [customers, engineers, machines, pmsSchedule, plannedVisits, visitRules, tickets] = await Promise.all([
    dataService.customers(),
    dataService.engineers(),
    dataService.machines(),
    dataService.pmsSchedule(),
    dataService.plannedVisits(),
    dataService.customerVisitRules(),
    dataService.tickets(),
  ]);
  const engineerId = session.user.engineerId ?? "";
  const mine = <T extends { AssignedEngineer: string }>(rows: T[]) => (everyone ? rows : rows.filter((row) => row.AssignedEngineer === engineerId));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Planner" description="Planned visits, PMS, tickets and recurring visits by week or month." />
      <PlannerCalendar
        customers={customers}
        engineers={engineers}
        machines={machines}
        pmsSchedule={mine(pmsSchedule)}
        plannedVisits={mine(plannedVisits)}
        visitRules={mine(visitRules)}
        tickets={mine(tickets)}
        canAdmin={isAdmin(session.user.role)}
        canSeeAll={everyone}
        currentEngineerId={engineerId}
      />
    </div>
  );
}
