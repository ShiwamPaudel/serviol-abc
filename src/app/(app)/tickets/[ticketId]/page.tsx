import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { auth } from "@/auth";
import { ActivityTimeline } from "@/components/activity-timeline";
import { BackButton } from "@/components/back-button";
import { Detail, StatusDot } from "@/components/page";
import { ContractBadge, StatusBadge } from "@/components/status-badge";
import { TicketAcceptButton } from "@/components/ticket-accept-button";
import { TicketClosure, type ReportSummary } from "@/components/ticket-closure";
import { TicketDeleteButton } from "@/components/ticket-delete-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { serviceReportRequiredForServiceType } from "@/lib/constants";
import { getTicket } from "@/lib/data";
import { splitEmailsClient } from "@/lib/format";
import { isAdmin } from "@/lib/permissions";
import { reportMethods } from "@/lib/settings";
import { dataService } from "@/lib/turso/service";
import { formatDate, formatDateTime, todayKey } from "@/lib/utils";

export default async function TicketDetailPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  const session = await auth();
  const ticket = await getTicket(ticketId);
  if (!ticket) notFound();
  const role = session?.user.role;
  const isEngineer = role === "Engineer";
  if (isEngineer && session?.user.engineerId !== ticket.AssignedEngineer) notFound();

  const [pmsSchedule, tickets, report, methods] = await Promise.all([
    dataService.pmsSchedule(),
    dataService.tickets(),
    dataService.serviceReportForTicket(ticket.TicketID),
    reportMethods(),
  ]);
  const reportFiles = report?.Method === "Upload" ? await dataService.reportFiles(ticket.TicketID) : [];
  const machineId = ticket.machine?.MachineID || ticket.MachineID || ticket.InstallationID || "";
  const today = todayKey();
  const machinePms = pmsSchedule.filter((pms) => pms.MachineID === machineId).sort((a, b) => a.DueDate.localeCompare(b.DueDate));
  const lastPms = machinePms.filter((pms) => pms.Status === "Completed").at(-1);
  const nextPms = machinePms.find((pms) => pms.Status !== "Completed" && pms.DueDate >= today);
  const history = tickets
    .filter((item) => (item.MachineID || item.InstallationID) === machineId && item.TicketID !== ticket.TicketID)
    .filter((item) => !isEngineer || item.AssignedEngineer === session?.user.engineerId)
    .sort((a, b) => (b.TicketDate || "").localeCompare(a.TicketDate || ""))
    .slice(0, 5);

  const closed = ticket.TicketStatus === "Closed";
  const userIsAdmin = isAdmin(role);
  const isAssignee = isEngineer && session?.user.engineerId === ticket.AssignedEngineer;
  const device = [ticket.machine?.Brand, ticket.machine?.Model || ticket.Model].filter(Boolean).join(" ") || "Machine not linked";
  const reportSummary: ReportSummary | undefined = report
    ? {
        reportId: report.ReportID,
        reportNo: report.ReportNo,
        createdAt: report.CreatedAt,
        deviceStatus: report.DeviceStatus,
        customerName: report.CustomerName,
        customerDesignation: report.CustomerDesignation,
        engineerName: report.EngineerName,
        workDone: report.WorkDone,
        partsReplaced: report.PartsReplaced,
        emailStatus: report.EmailStatus,
        emailTo: report.EmailTo,
        emailError: report.EmailError,
        method: report.Method,
        files: reportFiles.map((file) => ({ id: file.FileID, name: file.FileName, mimeType: file.MimeType, size: Number(file.Size) || 0 })),
      }
    : undefined;

  const coverage = ticket.machine?.ContractType || ticket.ContractType || "";
  const coverageUntil = coverage === "Under Warranty" || coverage === "Out of Warranty" ? ticket.machine?.WarrantyExpiry : ticket.machine?.ContractEnd;
  const reportContext = {
    institution: ticket.customer?.NameOfCustomer || ticket.NameOfCustomer || "",
    address: [ticket.customer?.Address, ticket.customer?.District, ticket.customer?.Province].filter(Boolean).join(", "),
    contact: [ticket.customer?.ContactPerson, ticket.customer?.Phone].filter(Boolean).join(", "),
    department: ticket.machine?.Department || "",
    device,
    serial: ticket.machine?.SerialNumber || "",
    coverage,
    coverageUntil: coverageUntil ? formatDate(coverageUntil) : "",
    serviceType: ticket.ServiceType,
    callDate: ticket.TicketDate ? formatDate(ticket.TicketDate) : "",
    problem: ticket.ProblemDescription || "",
    engineerName: ticket.engineer?.EngineerName || session?.user.name || "",
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs text-fg-3">{ticket.TicketID}</p>
          <h1 className="mt-1 text-2xl font-medium text-fg">{ticket.TicketTitle}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <StatusBadge status={ticket.TicketStatus} />
            <span className="text-xs text-fg-3">{ticket.ServiceType}</span>
            {ticket.TicketAcceptedAt ? (
              <StatusDot tone="teal">Accepted {formatDateTime(ticket.TicketAcceptedAt)}</StatusDot>
            ) : !closed ? (
              <StatusDot tone="grey">Not accepted yet</StatusDot>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <BackButton />
          {isAssignee && !closed && !ticket.TicketAcceptedAt ? <TicketAcceptButton ticketId={ticket.TicketID} /> : null}
          {userIsAdmin ? (
            <>
              <Button asChild variant="secondary">
                <Link href={`/tickets/${ticket.TicketID}/edit`}>
                  <Pencil />
                  Edit
                </Link>
              </Button>
              <TicketDeleteButton ticketId={ticket.TicketID} />
            </>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                <Detail label="Institution">{ticket.customer?.NameOfCustomer ?? ticket.NameOfCustomer ?? "Not linked"}</Detail>
                <Detail label="Department">{ticket.machine?.Department || "Not set"}</Detail>
                <Detail label="Engineer">{ticket.engineer?.EngineerName ?? "Unassigned"}</Detail>
                <Detail label="Opened">{formatDate(ticket.TicketDate)}</Detail>
                <Detail label="Visit date">{formatDate(ticket.VisitDate)}</Detail>
                <Detail label={closed ? "Closed" : "Last updated"}>{closed ? formatDate(ticket.CompletionDate) : formatDateTime(ticket.LastUpdated)}</Detail>
                {ticket.PMSID ? <Detail label="PMS">{ticket.PMSNumber ? `No. ${ticket.PMSNumber}` : ticket.PMSID}</Detail> : null}
                {ticket.AssistedBy ? <Detail label="Assisted by">{ticket.AssistedBy}</Detail> : null}
              </dl>
              <div>
                <p className="text-xs text-fg-3">Problem</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-fg">{ticket.ProblemDescription}</p>
              </div>
              {ticket.EngineerRemarks ? (
                <div>
                  <p className="text-xs text-fg-3">Engineer remarks</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-fg">{ticket.EngineerRemarks}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <TicketClosure
            ticketId={ticket.TicketID}
            reportRequired={serviceReportRequiredForServiceType(ticket.ServiceType)}
            canAct={!closed && (userIsAdmin || isAssignee)}
            canResend={userIsAdmin}
            isClosed={closed}
            engineerRemarks={ticket.EngineerRemarks}
            report={reportSummary}
            institutionEmail={splitEmailsClient(ticket.customer?.Email).join(", ")}
            methods={methods}
            context={reportContext}
          />

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline logs={[...(ticket.logs ?? [])].sort((a, b) => b.UpdateDate.localeCompare(a.UpdateDate))} />
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Machine</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div>
                {machineId ? (
                  <Link href={`/machines/${machineId}`} className="text-sm font-medium text-fg underline-offset-4 hover:underline">
                    {device}
                  </Link>
                ) : (
                  <p className="text-sm font-medium text-fg">{device}</p>
                )}
                <p className="mt-0.5 font-mono text-xs text-fg-3">S.N. {ticket.machine?.SerialNumber || "not set"}</p>
              </div>
              <dl className="grid grid-cols-2 gap-4">
                <Detail label="Coverage">
                  <ContractBadge contract={ticket.machine?.ContractType || ticket.ContractType} />
                </Detail>
                <Detail label="Warranty until">{formatDate(ticket.machine?.WarrantyExpiry)}</Detail>
                <Detail label="Last PMS">{formatDate(lastPms?.CompletionDate || lastPms?.DueDate)}</Detail>
                <Detail label="Next PMS">{formatDate(nextPms?.DueDate)}</Detail>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Earlier tickets on this machine</CardTitle>
            </CardHeader>
            <CardContent>
              {history.length ? (
                <ul className="flex flex-col divide-y divide-line">
                  {history.map((item) => (
                    <li key={item.TicketID}>
                      <Link href={`/tickets/${item.TicketID}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-fg">
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-fg">{item.TicketTitle}</span>
                          <span className="block text-xs text-fg-3">{formatDate(item.TicketDate)}</span>
                        </span>
                        <StatusBadge status={item.TicketStatus} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-3">None</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
