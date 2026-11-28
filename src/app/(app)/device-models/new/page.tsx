import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DeviceModelForm } from "@/components/device-model-form";
import { PageHeader } from "@/components/page";
import { isAdmin } from "@/lib/permissions";

export const metadata = { title: "New device model" };

export default async function NewDeviceModelPage() {
  const session = await auth();
  if (!isAdmin(session?.user.role)) redirect("/machines");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="New device model" />
      <DeviceModelForm />
    </div>
  );
}
