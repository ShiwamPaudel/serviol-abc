import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { setCalendarMode } from "@/lib/calendar-mode";
import { isSettingKey, reportMethods, settingKeys } from "@/lib/settings";
import { dataService } from "@/lib/turso/service";

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const body = (await request.json()) as { key?: string; value?: boolean };
  if (!body.key || !isSettingKey(body.key) || typeof body.value !== "boolean") {
    return NextResponse.json({ error: "Unknown setting" }, { status: 400 });
  }

  if (body.value === false && (body.key === settingKeys.reportDigital || body.key === settingKeys.reportUpload)) {
    const methods = await reportMethods();
    const otherOn = body.key === settingKeys.reportDigital ? methods.upload : methods.digital;
    if (!otherOn) return NextResponse.json({ error: "Keep at least one way to submit service reports" }, { status: 400 });
  }

  await dataService.saveSetting(body.key, String(body.value), session.user.name ?? session.user.email ?? "Admin");
  if (body.key === settingKeys.calendarNepali) setCalendarMode(body.value ? "BS" : "AD");
  return NextResponse.json({ ok: true });
}
