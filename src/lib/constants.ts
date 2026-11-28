import type { ContractType, DeviceStatus, ServiceType, TicketStatus, UserRole } from "@/types/service";

export const serviceTypes: ServiceType[] = [
  "General Visit",
  "Pre - Installation",
  "Installation",
  "Application Issue",
  "Breakdown (On-site Addressed)",
  "Breakdown (On-call Addressed)",
  "PMS",
];

const serviceReportOptionalTypes = new Set<string>([
  "General Visit",
  "Breakdown (On-call Addressed)",
]);

export function serviceReportRequiredForServiceType(serviceType?: string) {
  return !serviceReportOptionalTypes.has(serviceType ?? "");
}

export const ticketStatuses: TicketStatus[] = ["Pending", "Closed"];

export const contractTypes: ContractType[] = [
  "Under Warranty",
  "Under AMC",
  "RRC",
  "Out of Warranty",
  "CMC",
  "Demo Unit",
];

export const roles: UserRole[] = ["Admin", "Viewer", "Engineer"];

export const deviceStatuses: DeviceStatus[] = ["Working satisfactorily", "Further action required", "Referred to workshop", "Others"];

export function isBreakdownServiceType(serviceType?: string) {
  return (serviceType ?? "").startsWith("Breakdown");
}
