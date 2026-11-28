import Link from "next/link";
import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { auth } from "@/auth";
import { EngineerCard } from "@/components/engineer-card";
import { LeaveRequestsAdmin } from "@/components/leave-requests-admin";
import { EmptyState, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { isEngineerResigned } from "@/lib/engineers";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export const metadata = { title: "Engineers" };

export default async function EngineersPage() {
  const [session, engineers, leaveRequests] = await Promise.all([auth(), dataService.engineers(), dataService.leaveRequests()]);
  if (!canViewAll(session?.user.role)) redirect("/dashboard");
  const canManage = isAdmin(session?.user.role);
  const ordered = [...engineers].sort(
    (a, b) => Number(isEngineerResigned(a)) - Number(isEngineerResigned(b)) || a.EngineerName.localeCompare(b.EngineerName),
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Engineers"
        actions={
          canManage ? (
            <Button asChild>
              <Link href="/engineers/new">
                <UserPlus />
                New engineer
              </Link>
            </Button>
          ) : null
        }
      />
      {ordered.length ? (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {ordered.map((engineer) => (
            <EngineerCard key={engineer.EngineerID} engineer={engineer} canManage={canManage} />
          ))}
        </div>
      ) : (
        <EmptyState title="No engineers yet" />
      )}
      <LeaveRequestsAdmin initialRequests={leaveRequests.sort((a, b) => b.CreatedAt.localeCompare(a.CreatedAt))} canReview={canManage} />
    </div>
  );
}
