import { PageHeader } from "@/components/page";
import { SettingsTabs } from "@/components/settings-tabs";
import { settingsAccess } from "./access";

export const metadata = { title: "Settings" };

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { canEdit } = await settingsAccess();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" description={canEdit ? undefined : "View only"} />
      <SettingsTabs />
      {children}
    </div>
  );
}
