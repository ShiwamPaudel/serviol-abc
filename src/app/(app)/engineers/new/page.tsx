import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EngineerAccountForm } from "@/components/engineer-account-form";
import { PageHeader } from "@/components/page";
import { isAdmin } from "@/lib/permissions";

export const metadata = { title: "New engineer" };

export default async function NewEngineerPage() {
  const session = await auth();
  if (!isAdmin(session?.user.role)) redirect("/engineers");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="New engineer" description="Creates the engineer profile and their login." />
      <EngineerAccountForm />
    </div>
  );
}
