import { StatusDot } from "@/components/page";
import type { ContractType, TicketStatus } from "@/types/service";

export function StatusBadge({ status }: { status: TicketStatus | string }) {
  const closed = status === "Closed" || status === "Resolved" || status === "Done" || status === "Completed";
  return <StatusDot tone={closed ? "green" : "amber"}>{status === "Done" || status === "Completed" ? "Done" : closed ? "Closed" : "Pending"}</StatusDot>;
}

export function ContractBadge({ contract }: { contract: ContractType | string }) {
  const tone = contract === "Out of Warranty" ? "grey" : contract.includes("Warranty") ? "green" : contract ? "teal" : "grey";
  return <StatusDot tone={tone}>{contract || "Not set"}</StatusDot>;
}
