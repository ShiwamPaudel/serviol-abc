import Link from "next/link";
import { redirect } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { auth } from "@/auth";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { compareDateValues } from "@/lib/coverage";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { dataService } from "@/lib/turso/service";
import type { Machine } from "@/types/service";

type ContractMachine = {
  machine: Machine;
  customerName: string;
  expiryDate: Date;
  expiryLabel: string;
  source: "Warranty" | "Contract";
  contractType: string;
};

function parseDate(value?: string) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function daysUntil(date: Date, today: Date) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return Math.round((end - start) / 86400000);
}

export default async function ContractsPage() {
  const session = await auth();
  if (!canViewAll(session?.user.role)) redirect("/dashboard");

  const [machines, customers, contracts] = await Promise.all([
    dataService.machines(),
    dataService.customers(),
    dataService.contracts(),
  ]);
  const customerById = new Map(customers.map((customer) => [customer.CustomerID, customer]));
  const contractsByInstallation = contracts.reduce<Map<string, typeof contracts>>((grouped, contract) => {
    const group = grouped.get(contract.InstallationID) ?? [];
    group.push(contract);
    grouped.set(contract.InstallationID, group);
    return grouped;
  }, new Map());
  const today = new Date();

  const rows = machines
    .map<ContractMachine | null>((machine) => {
      const customer = customerById.get(machine.CustomerID);
      const machineContracts = (contractsByInstallation.get(machine.InstallationID ?? "") ?? [])
        .sort((a, b) => compareDateValues(b.ContractEnd, a.ContractEnd));
      const latestContract = machineContracts[0];
      const expiryValue = latestContract?.ContractEnd || machine.WarrantyExpiry;
      const expiryDate = parseDate(expiryValue);

      if (!expiryDate) return null;

      return {
        machine,
        customerName: customer?.HospitalName || customer?.NameOfCustomer || machine.NameOfCustomer || "Customer not linked",
        expiryDate,
        expiryLabel: expiryValue,
        source: latestContract ? "Contract" : "Warranty",
        contractType: latestContract?.ContractType || "Warranty",
      };
    })
    .filter((row): row is ContractMachine => row != null)
    .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime());

  const expired = rows.filter((row) => compareDateValues(row.expiryLabel, today) < 0);
  const expiringSoon = rows.filter((row) => {
    const days = daysUntil(row.expiryDate, today);
    return days >= 0 && days <= 30;
  });
  const active = rows.filter((row) => compareDateValues(row.expiryLabel, today) >= 0 && !expiringSoon.includes(row));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Contracts"
        description="Warranty and contract coverage ending within 30 days, or already expired."
        actions={
          isAdmin(session?.user.role) ? (
            <Button asChild>
              <Link href="/contracts/new">
                <FilePlus2 />
                New renewal
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <Metric title="Expired" value={expired.length} />
        <Metric title="Expiring 30 days" value={expiringSoon.length} />
        <Metric title="Active coverage" value={active.length} />
      </div>

      <ContractList title="Expiring in 30 days" rows={expiringSoon} empty="Nothing expiring soon" tone="amber" />
      <ContractList title="Expired" rows={expired} empty="Nothing expired" tone="rose" />
      <ContractList title="Active" rows={active.slice(0, 12)} empty="No active coverage" tone="green" />
    </div>
  );
}

function ContractList({ title, rows, empty }: { title: string; rows: ContractMachine[]; empty: string; tone?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {rows.map((row) => (
              <li key={row.machine.MachineID}>
                <Link href={"/machines/" + row.machine.MachineID} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_120px_120px] sm:items-center sm:gap-4">
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-fg">{row.customerName}</span>
                    <span className="block truncate text-xs text-fg-3">
                      {[row.machine.Model, row.machine.SerialNumber, row.machine.Department].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="text-xs text-fg-2 sm:text-sm">{row.contractType}</span>
                  <span className="text-xs tabular text-fg-2 sm:text-right sm:text-sm">{formatDate(row.expiryLabel)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-3">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ title, value }: { title: string; value: number; icon?: unknown; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-fg-3">{title}</p>
      <p className="mt-2 text-[28px] font-medium leading-none tabular text-fg">{value}</p>
    </div>
  );
}
