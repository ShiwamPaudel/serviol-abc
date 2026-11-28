import { SettingToggle } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { reportMethods, settingKeys } from "@/lib/settings";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Service reports · Settings" };

export default async function ReportSettingsPage() {
  const { canEdit } = await settingsAccess();
  const methods = await reportMethods();

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Service reports</CardTitle>
        <CardDescription>
          How engineers submit the report that closes a ticket. With both on, the engineer chooses. At least one stays on. Either way the report is emailed to the
          institution.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="divide-y divide-line">
          <SettingToggle
            settingKey={settingKeys.reportDigital}
            initial={methods.digital}
            label="Digital service report"
            description="Filled in the app and signed on screen by the customer. A PDF is generated."
            canEdit={canEdit}
          />
          <SettingToggle
            settingKey={settingKeys.reportUpload}
            initial={methods.upload}
            label="Capture or upload report"
            description="Photos of the paper report, or a PDF. Photos are compressed on the phone."
            canEdit={canEdit}
          />
        </div>
      </CardContent>
    </Card>
  );
}
