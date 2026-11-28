import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";

export async function DELETE(_request: Request, { params }: { params: Promise<{ modelId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { modelId } = await params;
  const inUse = (await dataService.installations()).filter((item) => item.ModelID === modelId).length;
  if (inUse) {
    return NextResponse.json({ error: `${inUse} machine(s) use this model. Delete those installations first.` }, { status: 409 });
  }

  await dataService.deleteDeviceModel(modelId);
  return NextResponse.json({ ok: true });
}
