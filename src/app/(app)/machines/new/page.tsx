import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { MachineForm } from "@/components/machine-form";
import { PageHeader } from "@/components/page";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export const metadata = { title: "New installation" };

export default async function NewMachinePage() {
  const session = await auth();
  if (!isAdmin(session?.user.role)) redirect("/machines");
  const [customers, deviceModels] = await Promise.all([dataService.customers(), dataService.deviceModels()]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="New installation" description="PMS dates are generated from the model's interval until warranty ends." />
      <MachineForm customers={customers} deviceModels={deviceModels} />
    </div>
  );
}
