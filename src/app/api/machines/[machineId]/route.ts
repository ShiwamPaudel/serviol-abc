import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

// Deletes an installation added by mistake, with its PMS schedule and contracts.
// Refused while tickets or service-center records still point at it.
export async function DELETE(_request: Request, { params }: { params: Promise<{ machineId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { machineId } = await params;
  const [installations, tickets, movements] = await Promise.all([
    dataService.installations(),
    dataService.tickets(),
    dataService.serviceCenterMovements(),
  ]);
  if (!installations.some((item) => item.InstallationID === machineId)) {
    return NextResponse.json({ error: "Machine not found" }, { status: 404 });
  }

  const ticketCount = tickets.filter((item) => item.MachineID === machineId || item.InstallationID === machineId).length;
  const serviceCenterCount = movements.filter((item) => item.InstallationID === machineId).length;
  if (ticketCount || serviceCenterCount) {
    return NextResponse.json(
      {
        error: ticketCount
          ? `This machine has ${ticketCount} ticket(s). Delete them first.`
          : "This machine has service center history and cannot be deleted.",
      },
      { status: 409 },
    );
  }

  await dataService.deleteInstallation(machineId);
  return NextResponse.json({ ok: true });
}
