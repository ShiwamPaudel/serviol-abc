import { StatusDot } from "@/components/page";
import { SettingToggle, SmsTestForm } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { settingKeys, smsSettings } from "@/lib/settings";
import { smsConfigStatus } from "@/lib/sms";
import { dataService } from "@/lib/turso/service";
import { formatDateTime } from "@/lib/utils";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "SMS alerts · Settings" };

export default async function SmsSettingsPage() {
  const { canEdit } = await settingsAccess();
  const [sms, smsLogs] = await Promise.all([smsSettings(), dataService.recentSmsLogs(25)]);
  const smsConfig = smsConfigStatus();

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>SMS alerts</CardTitle>
          <CardDescription>Sent to the institution&apos;s mobile number through Aakash SMS.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="divide-y divide-line">
            <SettingToggle settingKey={settingKeys.smsEnabled} initial={sms.enabled} label="Send SMS" canEdit={canEdit} />
            <SettingToggle
              settingKey={settingKeys.smsBreakdown}
              initial={sms.breakdown}
              label="Breakdown recorded"
              description="When a breakdown ticket is created"
              canEdit={canEdit}
            />
            <SettingToggle
              settingKey={settingKeys.smsPms}
              initial={sms.pms}
              label="PMS due"
              description="At 9:00 AM on the PMS due date"
              canEdit={canEdit}
            />
          </div>
          <div className="border-t border-line pt-4">
            <StatusDot tone={smsConfig.configured ? "green" : "amber"}>{smsConfig.configured ? "Token configured" : "AAKASH_SMS_TOKEN not set"}</StatusDot>
          </div>
          {canEdit ? <SmsTestForm /> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent messages</CardTitle>
          <CardDescription>Every send attempt, including skipped and failed ones.</CardDescription>
        </CardHeader>
        <CardContent>
          {smsLogs.length ? (
            <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
              {smsLogs.map((log) => (
                <li key={log.SmsLogID} className="px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm text-fg">
                      {log.Event} · <span className="tabular">{log.Recipient || "no number"}</span>
                    </span>
                    <StatusDot tone={log.Status === "Sent" ? "green" : log.Status === "Failed" ? "red" : "grey"}>{log.Status}</StatusDot>
                  </div>
                  <p className="truncate text-xs text-fg-3">
                    {formatDateTime(log.CreatedAt)} · {log.Response}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-3">No messages yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
