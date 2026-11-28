import Link from "next/link";
import { AccountActiveToggle, AccountForm } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dataService } from "@/lib/turso/service";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Accounts · Settings" };

export default async function AccountsSettingsPage() {
  const { user: me, canEdit } = await settingsAccess();
  const users = await dataService.users();
  const accounts = users.filter((user) => !user.EngineerID).sort((a, b) => a.Name.localeCompare(b.Name));

  return (
    <Card>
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
              <AccountActiveToggle userId={user.UserID} active={user.ActiveStatus !== "Inactive"} canEdit={canEdit && user.UserID !== me.id} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
