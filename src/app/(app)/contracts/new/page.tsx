import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { BackButton } from "@/components/back-button";
import { ContractRenewalForm } from "@/components/contract-renewal-form";
import { PageHeader } from "@/components/page";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export const metadata = { title: "New renewal" };

export default async function NewContractRenewalPage() {
  const session = await auth();
  if (!isAdmin(session?.user.role)) redirect("/contracts");
  const [customers, machines] = await Promise.all([dataService.customers(), dataService.machines()]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="New renewal"
        description="AMC, CMC or RRC for one machine. PMS dates are generated for the contract period."
        actions={<BackButton fallback="/contracts" />}
      />
      <div className="max-w-3xl rounded-xl border border-line bg-surface p-5">
        <ContractRenewalForm customers={customers} machines={machines} />
      </div>
    </div>
  );
}
