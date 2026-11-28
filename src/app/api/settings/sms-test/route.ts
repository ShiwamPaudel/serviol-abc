import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { sendTestSms } from "@/lib/sms";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const body = (await request.json()) as { phone?: string };
  const result = await sendTestSms(body.phone ?? "");
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
