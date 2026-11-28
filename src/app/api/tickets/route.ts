import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isBreakdownServiceType, serviceTypes } from "@/lib/constants";
import { machineCoverage } from "@/lib/coverage";
import { resignedEngineerError } from "@/lib/engineer-guard";
import { sendNotification } from "@/lib/notifications";
import { isAdmin } from "@/lib/permissions";
import { notifyEngineerTicketAssigned } from "@/lib/push-notifications";
import { sendBreakdownSms } from "@/lib/ticket-lifecycle";
import { dataService } from "@/lib/turso/service";
import { compactId, todayKey, uniqueCompactId } from "@/lib/utils";
import type { ServiceType, Ticket } from "@/types/service";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tickets = await dataService.tickets();
  const visibleTickets =
    session.user.role === "Engineer"
      ? tickets.filter((ticket) => session.user.engineerId && ticket.AssignedEngineer === session.user.engineerId)
      : tickets;
  return NextResponse.json({ tickets: visibleTickets });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const body = (await request.json()) as Partial<Ticket>;
  const title = String(body.TicketTitle ?? "").trim().slice(0, 160);
  const problem = String(body.ProblemDescription ?? "").trim().slice(0, 2000);
  const serviceType = serviceTypes.includes(body.ServiceType as ServiceType) ? (body.ServiceType as ServiceType) : "Breakdown (On-site Addressed)";
  if (!body.MachineID || title.length < 3 || problem.length < 5) {
    return NextResponse.json({ error: "Machine, title and problem description are required" }, { status: 400 });
  }
  const resignedError = await resignedEngineerError(body.AssignedEngineer);
  if (resignedError) return NextResponse.json({ error: resignedError }, { status: 400 });

  const [tickets, machines, customers, contracts] = await Promise.all([
    dataService.tickets(),
    dataService.machines(),
    dataService.customers(),
    dataService.contracts(),
  ]);
  const machine = machines.find((item) => item.MachineID === body.MachineID);
  if (!machine) return NextResponse.json({ error: "Machine not found" }, { status: 400 });
  const customer = customers.find((item) => item.CustomerID === machine.CustomerID);
  const coverage = machineCoverage(
    machine.WarrantyExpiry,
    contracts.filter((contract) => contract.InstallationID === machine.InstallationID),
  );
  const now = new Date().toISOString();
  const today = todayKey();

  const ticket: Ticket = {
    TicketID: uniqueCompactId("TKT", tickets.map((item) => item.TicketID)),
    TicketDate: today,
    Date: today,
    CustomerID: machine.CustomerID,
    NameOfCustomer: customer?.NameOfCustomer || machine.NameOfCustomer || "",
    MachineID: machine.MachineID,
    InstallationID: machine.MachineID,
    Model: machine.Model,
    TicketTitle: title,
    ProblemDescription: problem,
    Description: problem,
    ServiceType: serviceType,
    Priority: "Medium",
    ContractType: coverage.contractType,
    WarrantyStatus: coverage.warrantyStatus,
    AssignedEngineer: body.AssignedEngineer ?? "",
    TicketAcceptedAt: "",
    TicketAcceptedBy: "",
    AssistedBy: String(body.AssistedBy ?? "").slice(0, 200),
    TicketStatus: "Pending",
    ResponseType: "",
    OpenedBy: session.user.name ?? session.user.email ?? "System",
    EngineerRemarks: "",
    Resolution: "",
    VisitDate: body.VisitDate ?? today,
    CompletionDate: "",
    ClosureStatus: "Pending",
    Latitude: customer?.Latitude || "",
    Longitude: customer?.Longitude || "",
    LastUpdated: now,
    PMSID: "",
    PMSNumber: "",
  };

  await dataService.createTicket(ticket);
  await dataService.createTicketLog({
    LogID: compactId("LOG"),
    TicketID: ticket.TicketID,
    UpdatedBy: session.user.name ?? "System",
    UpdateDate: now,
    Status: ticket.TicketStatus,
    Remarks: "Ticket created",
    AttachmentURL: "",
    Latitude: ticket.Latitude,
    Longitude: ticket.Longitude,
  });

  const followUps: Promise<unknown>[] = [];
  if (isBreakdownServiceType(ticket.ServiceType)) followUps.push(sendBreakdownSms(ticket));
  if (ticket.AssignedEngineer) {
    const engineer = (await dataService.engineers()).find((item) => item.EngineerID === ticket.AssignedEngineer);
    if (engineer?.Email) {
      followUps.push(
        sendNotification({
          type: "Ticket created",
          recipient: engineer.Email,
          subject: `Ticket assigned: ${ticket.TicketTitle}`,
          message: `${ticket.TicketID} has been assigned to you.`,
        }),
      );
    }
    followUps.push(notifyEngineerTicketAssigned(ticket));
  }
  await Promise.allSettled(followUps);

  return NextResponse.json({ ticket }, { status: 201 });
}
