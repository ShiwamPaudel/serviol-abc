import { StatusDot } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { emailConfigStatus, emailTestRecipients } from "@/lib/email";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Email · Settings" };

export default async function EmailSettingsPage() {
  await settingsAccess();
  const email = emailConfigStatus();
  const testTo = emailTestRecipients();

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription>Service reports go to the institution&apos;s emails and the daily report to the list below. Both are sent with Resend.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <StatusDot tone={email.configured ? "green" : "amber"}>{email.configured ? "Configured" : `Missing ${email.missing.join(", ")}`}</StatusDot>
        {testTo.length ? (
          <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-fg-2">
            Test mode: every email goes only to {testTo.join(", ")}. Remove EMAIL_TEST_TO once your domain is verified in Resend.
          </p>
        ) : null}
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-fg-3">From</dt>
          <dd className="break-all text-fg-2">{process.env.EMAIL_FROM || <span className="text-fg-3">Not set (EMAIL_FROM)</span>}</dd>
          <dt className="text-fg-3">Reply to</dt>
          <dd className="break-all text-fg-2">{process.env.EMAIL_REPLY_TO || <span className="text-fg-3">Same as from</span>}</dd>
          <dt className="text-fg-3">Daily report</dt>
          <dd className="break-all text-fg-2">{process.env.REPORT_EMAIL_TO || <span className="text-fg-3">No recipients (REPORT_EMAIL_TO)</span>}</dd>
        </dl>
      </CardContent>
    </Card>
  );
}
