import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

// Enable or disable an Admin/Viewer login. Engineers are handled by resignation.
export async function PATCH(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { userId } = await params;
  const body = (await request.json()) as { active?: boolean };
  const user = await dataService.user(userId);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (user.EngineerID) return NextResponse.json({ error: "Manage engineer logins from Engineers" }, { status: 400 });
  if (user.UserID === session.user.id) return NextResponse.json({ error: "You cannot disable your own login" }, { status: 400 });

  await dataService.updateUser(userId, { ActiveStatus: body.active ? "Active" : "Inactive" });
  return NextResponse.json({ ok: true });
}
