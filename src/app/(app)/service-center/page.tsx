import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EmptyState, PageHeader } from "@/components/page";
import { ServiceCenterPanel } from "@/components/service-center-panel";
import { isEngineerActive } from "@/lib/engineers";
import { isAdmin } from "@/lib/permissions";
import { latestOpenMovementByInstallation, tasksByMovement } from "@/lib/service-center";
import { dataService } from "@/lib/turso/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Service center" };

export default async function ServiceCenterPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [machines, customers, movements, tasks, engineers] = await Promise.all([
    dataService.machines(),
    dataService.customers(),
    dataService.serviceCenterMovements(),
    dataService.serviceCenterTasks(),
    dataService.engineers(),
  ]);
  const openByInstallation = latestOpenMovementByInstallation(movements);
  const taskGroups = tasksByMovement(tasks);
  const rows = machines
    .map((machine) => {
      const movement = openByInstallation.get(machine.InstallationID ?? machine.MachineID);
      return movement ? { machine, movement, tasks: taskGroups.get(movement.MovementID) ?? [] } : null;
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => b.movement.ReceivedAt.localeCompare(a.movement.ReceivedAt));
  const engineerOptions = engineers.filter(isEngineerActive).map((engineer) => ({ id: engineer.EngineerID, name: engineer.EngineerName }));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Service center" description="Machines brought in for repair. Send one here from its machine page." />
      {rows.map(({ machine, movement, tasks: movementTasks }) => (
        <ServiceCenterPanel
          key={movement.MovementID}
          machine={machine}
          movement={movement}
          tasks={movementTasks}
          customers={customers}
          engineers={engineerOptions}
          currentEngineerId={session.user.engineerId ?? ""}
          isAdmin={isAdmin(session.user.role)}
          showMachineLink
        />
      ))}
      {!rows.length ? <EmptyState title="No machines in the service center" /> : null}
    </div>
  );
}
