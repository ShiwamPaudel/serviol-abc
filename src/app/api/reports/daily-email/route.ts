import { NextResponse } from "next/server";
import { hasCronAccess } from "@/lib/cron";
import { loadCalendarMode } from "@/lib/settings";
import { dailyReportEmailConfigStatus, sendDailyReportEmail } from "@/lib/daily-report-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!hasCronAccess(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await loadCalendarMode();

  const config = dailyReportEmailConfigStatus();
  if (!config.configured) {
    return NextResponse.json({ error: `Email config missing: ${config.missing.join(", ")}` }, { status: 400 });
  }

  const url = new URL(request.url);
  const result = await sendDailyReportEmail(url.searchParams.get("date") ?? undefined);
  return NextResponse.json({ result });
}
