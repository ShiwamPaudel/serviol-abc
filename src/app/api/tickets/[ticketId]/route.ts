import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { serviceReportRequiredForServiceType } from "@/lib/constants";
import { getTicket } from "@/lib/data";
import { resignedEngineerError } from "@/lib/engineer-guard";
import { isAdmin } from "@/lib/permissions";
import { notifyEngineerTicketAssigned } from "@/lib/push-notifications";
import { afterTicketClosed, afterTicketReopened } from "@/lib/ticket-lifecycle";
import { dataService } from "@/lib/turso/service";
import { compactId, todayKey } from "@/lib/utils";
import type { Ticket } from "@/types/service";

function canViewTicket(user: { role?: string | null; engineerId?: string | null }, ticket: Ticket) {
  if (user.role === "Engineer") return Boolean(user.engineerId && user.engineerId === ticket.AssignedEngineer);
  return true;
}

// Fields an admin may set through the edit form. Anything else in the body is ignored.
const adminFields = [
  "CustomerID",
  "MachineID",
  "TicketTitle",
  "ProblemDescription",
  "ServiceType",
  "ContractType",
  "AssignedEngineer",
  "AssistedBy",
  "TicketStatus",
  "VisitDate",
  "Latitude",
  "Longitude",
  "EngineerRemarks",
  "Resolution",
] as const;
const engineerFields = new Set(["TicketStatus", "EngineerRemarks", "Resolution"]);

export async function GET(_request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ticketId } = await params;
  const ticket = await getTicket(ticketId);
  if (!ticket || !canViewTicket(session.user, ticket)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ticket });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role === "Viewer") return NextResponse.json({ error: "View-only access" }, { status: 403 });

  const { ticketId } = await params;
  const body = (await request.json()) as Partial<Ticket> & { AcceptTicket?: boolean };
  const existing = await dataService.ticket(ticketId);
  if (!existing || !canViewTicket(session.user, existing)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const actor = session.user.name ?? session.user.email ?? "User";

  if (body.AcceptTicket) {
    if (existing.TicketStatus === "Closed") return NextResponse.json({ error: "Closed tickets cannot be accepted." }, { status: 400 });
    if (!session.user.engineerId || session.user.engineerId !== existing.AssignedEngineer) {
      return NextResponse.json({ error: "Only the assigned engineer can accept this ticket." }, { status: 403 });
    }
    if (existing.TicketAcceptedAt) return NextResponse.json({ ticket: existing });

    const now = new Date().toISOString();
    const ticket = await dataService.updateTicket(ticketId, { TicketAcceptedAt: now, TicketAcceptedBy: actor });
    await dataService.createTicketLog({
      LogID: compactId("LOG"),
      TicketID: ticketId,
      UpdatedBy: actor,
      UpdateDate: now,
      Status: ticket.TicketStatus,
      Remarks: "Ticket accepted",
      AttachmentURL: "",
      Latitude: ticket.Latitude,
      Longitude: ticket.Longitude,
    });
    return NextResponse.json({ ticket });
  }

  const userIsAdmin = isAdmin(session.user.role);
  if (!userIsAdmin) {
    if (!session.user.engineerId || session.user.engineerId !== existing.AssignedEngineer) {
      return NextResponse.json({ error: "Only the assigned engineer can update this ticket." }, { status: 403 });
    }
    if (Object.keys(body).some((key) => !engineerFields.has(key))) {
      return NextResponse.json({ error: "Engineers can only add remarks and close assigned tickets." }, { status: 403 });
    }
  }

  const patch: Partial<Ticket> = {};
  for (const key of adminFields) {
    if (body[key] != null && (userIsAdmin || engineerFields.has(key))) {
      (patch as Record<string, unknown>)[key] = String(body[key]).slice(0, key === "ProblemDescription" ? 2000 : 1000);
    }
  }
  if (patch.MachineID && patch.MachineID !== existing.MachineID) {
    const machine = (await dataService.machines()).find((item) => item.MachineID === patch.MachineID);
    if (!machine) return NextResponse.json({ error: "Machine not found" }, { status: 400 });
    patch.InstallationID = machine.MachineID;
    patch.CustomerID = machine.CustomerID;
    patch.NameOfCustomer = machine.NameOfCustomer ?? "";
    patch.Model = machine.Model;
  }
  if (patch.ProblemDescription) patch.Description = patch.ProblemDescription;
  if (patch.TicketStatus) patch.TicketStatus = patch.TicketStatus === "Closed" ? "Closed" : "Pending";

  const engineerChanged = Boolean(patch.AssignedEngineer && patch.AssignedEngineer !== existing.AssignedEngineer);
  if (engineerChanged) {
    const resignedError = await resignedEngineerError(patch.AssignedEngineer);
    if (resignedError) return NextResponse.json({ error: resignedError }, { status: 400 });
    patch.TicketAcceptedAt = "";
    patch.TicketAcceptedBy = "";
  }

  const closing = existing.TicketStatus !== "Closed" && patch.TicketStatus === "Closed";
  const reopening = existing.TicketStatus === "Closed" && patch.TicketStatus === "Pending";
  if (closing) {
    const serviceType = patch.ServiceType ?? existing.ServiceType;
    if (serviceReportRequiredForServiceType(serviceType) && !(await dataService.serviceReportForTicket(ticketId))) {
      return NextResponse.json({ error: "Submit the service report to close this ticket." }, { status: 400 });
    }
    patch.CompletionDate = todayKey();
    if (patch.EngineerRemarks && !patch.Resolution) patch.Resolution = patch.EngineerRemarks;
  }
  if (reopening) {
    if (!userIsAdmin) return NextResponse.json({ error: "Only an admin can reopen a closed ticket." }, { status: 403 });
    patch.CompletionDate = "";
  }

  const ticket = await dataService.updateTicket(ticketId, patch);

  if (closing) {
    await afterTicketClosed(ticket, { name: actor, role: session.user.role });
  } else if (reopening) {
    await afterTicketReopened(ticket);
  } else if (ticket.PMSID && ticket.TicketStatus !== "Closed" && engineerChanged) {
    await dataService.updatePMSSchedule(ticket.PMSID, { AssignedEngineer: ticket.AssignedEngineer });
  }
  if (engineerChanged) await notifyEngineerTicketAssigned(ticket).catch((error) => console.warn("Assignment push failed", error));

  await dataService.createTicketLog({
    LogID: compactId("LOG"),
    TicketID: ticketId,
    UpdatedBy: actor,
    UpdateDate: new Date().toISOString(),
    Status: ticket.TicketStatus,
    Remarks: closing ? patch.EngineerRemarks || "Ticket closed" : reopening ? "Ticket reopened" : patch.EngineerRemarks || "Ticket updated",
    AttachmentURL: "",
    Latitude: ticket.Latitude,
    Longitude: ticket.Longitude,
  });

  return NextResponse.json({ ticket });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ ticketId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { ticketId } = await params;
  if (!(await dataService.ticket(ticketId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await dataService.deleteTicket(ticketId);
  return NextResponse.json({ ok: true });
}
