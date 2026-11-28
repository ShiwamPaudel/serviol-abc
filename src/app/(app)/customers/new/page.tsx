import { CustomerForm } from "@/components/customer-form";
import { PageHeader } from "@/components/page";

export const metadata = { title: "New institution" };

export default function NewCustomerPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="New institution" description="Service reports are emailed to the addresses here; SMS alerts go to the mobile number." />
      <CustomerForm />
    </div>
  );
}
