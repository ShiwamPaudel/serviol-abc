import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export async function PATCH(request: Request, { params }: { params: Promise<{ followupId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { followupId } = await params;
  const body = (await request.json()) as { done?: boolean };
  if (!(await dataService.followup(followupId))) return NextResponse.json({ error: "Follow-up not found" }, { status: 404 });

  const followup = await dataService.updateFollowup(
    followupId,
    body.done
      ? { Status: "Done", DoneBy: session.user.name ?? session.user.email ?? "Admin", DoneAt: new Date().toISOString() }
      : { Status: "Pending", DoneBy: "", DoneAt: "" },
  );
  return NextResponse.json({ followup });
}
