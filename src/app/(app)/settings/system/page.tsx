import { StatusDot } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasPushConfig } from "@/lib/push-notifications";
import { dataService } from "@/lib/turso/service";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "System · Settings" };

export default async function SystemSettingsPage() {
  await settingsAccess();
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>System</CardTitle>
        <CardDescription>Set through environment variables.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <StatusDot tone={dataService.isConfigured() ? "green" : "red"}>Database</StatusDot>
        <StatusDot tone={hasPushConfig() ? "green" : "amber"}>Push notifications</StatusDot>
        <StatusDot tone={process.env.CRON_SECRET ? "green" : "amber"}>Scheduled jobs (PMS 9:00 AM, daily report 7:00 PM)</StatusDot>
      </CardContent>
    </Card>
  );
}
