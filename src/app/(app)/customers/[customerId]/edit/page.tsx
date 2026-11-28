import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { CustomerForm } from "@/components/customer-form";
import { PageHeader } from "@/components/page";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export const metadata = { title: "Edit institution" };

export default async function EditCustomerPage({ params }: { params: Promise<{ customerId: string }> }) {
  const session = await auth();
  if (!isAdmin(session?.user.role)) redirect("/dashboard");
  const { customerId } = await params;
  const customer = (await dataService.customers()).find((item) => item.CustomerID === customerId);
  if (!customer) notFound();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Edit institution" description="Renaming updates the name on its machines, contracts and tickets." />
      <CustomerForm customer={customer} />
    </div>
  );
}
