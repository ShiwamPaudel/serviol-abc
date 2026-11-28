import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader, StatusDot } from "@/components/page";
import { AccountActiveToggle, AccountForm, ManageList, SettingToggle, SmsTestForm } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { emailConfigStatus } from "@/lib/email";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { hasPushConfig } from "@/lib/push-notifications";
import { settingKeys, smsSettings } from "@/lib/settings";
import { smsConfigStatus } from "@/lib/sms";
import { dataService } from "@/lib/turso/service";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

const sections = [
  ["sms", "SMS alerts"],
  ["email", "Email"],
  ["accounts", "Accounts"],
  ["institutions", "Institutions"],
  ["models", "Device models"],
  ["installations", "Installations"],
] as const;

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canViewAll(session.user.role)) redirect("/dashboard");
  const canEdit = isAdmin(session.user.role);

  const [sms, smsLogs, users, customers, models, machines] = await Promise.all([
    smsSettings(),
    dataService.recentSmsLogs(8),
    dataService.users(),
    dataService.customers(),
    dataService.deviceModels(),
    dataService.machines(),
  ]);
  const smsConfig = smsConfigStatus();
  const email = emailConfigStatus();
  const accounts = users.filter((user) => !user.EngineerID).sort((a, b) => a.Name.localeCompare(b.Name));
  const customerNames = new Map(customers.map((customer) => [customer.CustomerID, customer.NameOfCustomer]));
  const modelUse = new Map<string, number>();
  for (const machine of machines) if (machine.ModelID) modelUse.set(machine.ModelID, (modelUse.get(machine.ModelID) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" description={canEdit ? undefined : "View only"} />

      <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:px-0" aria-label="Sections">
        {sections.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm text-fg-2 hover:bg-raised hover:text-fg">
            {label}
          </a>
        ))}
      </nav>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card id="sms" className="scroll-mt-24">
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
            <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
              <StatusDot tone={smsConfig.configured ? "green" : "amber"}>{smsConfig.configured ? "Token configured" : "AAKASH_SMS_TOKEN not set"}</StatusDot>
            </div>
            {canEdit ? <SmsTestForm /> : null}
            {smsLogs.length ? (
              <div>
                <p className="mb-2 text-xs text-fg-3">Recent messages</p>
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
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card id="email" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Email</CardTitle>
              <CardDescription>Service reports and the daily report are sent with Resend.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <StatusDot tone={email.configured ? "green" : "amber"}>{email.configured ? "Configured" : `Missing ${email.missing.join(", ")}`}</StatusDot>
              {email.configured ? <p className="text-sm text-fg-2">From {process.env.EMAIL_FROM}</p> : null}
              <p className="text-sm text-fg-2">
                Daily report to {process.env.REPORT_EMAIL_TO ? process.env.REPORT_EMAIL_TO : <span className="text-fg-3">no recipients (REPORT_EMAIL_TO)</span>}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>System</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <StatusDot tone={dataService.isConfigured() ? "green" : "red"}>Database</StatusDot>
              <StatusDot tone={hasPushConfig() ? "green" : "amber"}>Push notifications</StatusDot>
              <StatusDot tone={process.env.CRON_SECRET ? "green" : "amber"}>Scheduled jobs (PMS 9:00 AM, daily report 7:00 PM)</StatusDot>
            </CardContent>
          </Card>
        </div>

        <Card id="accounts" className="scroll-mt-24 xl:col-span-2">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Accounts</CardTitle>
              <CardDescription>Viewers can see everything but change nothing. Engineer logins are created under Engineers.</CardDescription>
            </div>
            <Link href="/engineers" className="text-sm text-fg-3 hover:text-fg">
              Engineers
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {canEdit ? <AccountForm /> : null}
            <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
              {accounts.map((user) => (
                <li key={user.UserID} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-fg">
                      {user.Name} <span className="text-fg-3">· {user.Role}</span>
                    </span>
                    <span className="block truncate text-xs text-fg-3">{user.Email}</span>
                  </span>
                  <AccountActiveToggle userId={user.UserID} active={user.ActiveStatus !== "Inactive"} canEdit={canEdit && user.UserID !== session.user.id} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card id="institutions" className="scroll-mt-24">
          <CardHeader className="flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Institutions</CardTitle>
              <CardDescription>Only institutions with no machines or tickets can be deleted.</CardDescription>
            </div>
            {canEdit ? (
              <Link href="/customers/new" className="shrink-0 text-sm text-fg-3 hover:text-fg">
                Add
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            <ManageList
              noun="institution"
              deleteUrl="/api/customers"
              editHref="/customers/{id}/edit"
              canEdit={canEdit}
              items={customers.map((customer) => ({
                id: customer.CustomerID,
                title: customer.NameOfCustomer,
                meta: [customer.Phone, customer.Email].filter(Boolean).join(" · ") || "No contact details",
              }))}
            />
          </CardContent>
        </Card>

        <Card id="models" className="scroll-mt-24">
          <CardHeader className="flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Device models</CardTitle>
              <CardDescription>Models in use by a machine cannot be deleted.</CardDescription>
            </div>
            {canEdit ? (
              <Link href="/device-models/new" className="shrink-0 text-sm text-fg-3 hover:text-fg">
                Add
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            <ManageList
              noun="device model"
              deleteUrl="/api/device-models"
              canEdit={canEdit}
              items={models.map((model) => ({
                id: model.ModelID,
                title: [model.BrandName, model.Model].filter(Boolean).join(" "),
                meta: `PMS every ${model.PMSFrequency} days · ${modelUse.get(model.ModelID) ?? 0} installed`,
              }))}
            />
          </CardContent>
        </Card>

        <Card id="installations" className="scroll-mt-24 xl:col-span-2">
          <CardHeader>
            <CardTitle>Installations</CardTitle>
            <CardDescription>Deleting removes its PMS schedule and contracts. Machines with tickets or service center history are kept.</CardDescription>
          </CardHeader>
          <CardContent>
            <ManageList
              noun="installation"
              deleteUrl="/api/machines"
              canEdit={canEdit}
              items={machines.map((machine) => ({
                id: machine.MachineID,
                title: `${[machine.Brand, machine.Model].filter(Boolean).join(" ")} · S.N. ${machine.SerialNumber || "-"}`,
                meta: [customerNames.get(machine.CustomerID), machine.Department].filter(Boolean).join(" · "),
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
