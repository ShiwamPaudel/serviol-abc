import { auth } from "@/auth";
import { AttendanceReport } from "@/components/attendance-report";
import { LeaveRequestForm } from "@/components/leave-request-form";
import { MapAutoRefresh } from "@/components/map-auto-refresh";
import { PageHeader } from "@/components/page";
import { attendanceReportData, monthStartInAppTimeZone, todayInAppTimeZone } from "@/lib/attendance";
import { canViewAll } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Attendance" };

export default async function AttendancePage() {
  const session = await auth();
  const everyone = canViewAll(session?.user.role);
  const report = await attendanceReportData(everyone ? undefined : new Set(session?.user.engineerId ? [session.user.engineerId] : []));

  return (
    <div className="flex flex-col gap-5">
      <MapAutoRefresh />
      <PageHeader
        title="Attendance"
        description={
          everyone
            ? "Presence from accepted and closed tickets, location check-ins, service center work and approved leave."
            : "A day counts as present when you accept or close a ticket, check in, or log service center work."
        }
      />
      {session?.user.engineerId ? <LeaveRequestForm /> : null}
      <AttendanceReport
        engineers={report.engineers}
        events={report.events}
        defaultFrom={monthStartInAppTimeZone()}
        defaultTo={todayInAppTimeZone()}
        canChooseEngineer={everyone}
        canExportDailyPdf={everyone}
      />
    </div>
  );
}
