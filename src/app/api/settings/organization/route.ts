import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/permissions";
import { orgKeys, type OrgDetails } from "@/lib/settings";
import { dataService } from "@/lib/turso/service";

const limits: Record<keyof OrgDetails, number> = { name: 120, address: 200, phone: 80, servicePhone: 80, email: 120, website: 120 };

/** Saves the organisation details shown at the top of service reports. */
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as Partial<Record<keyof OrgDetails, unknown>>;
  const values = Object.fromEntries(
    (Object.keys(orgKeys) as (keyof OrgDetails)[]).map((field) => [field, String(body[field] ?? "").trim().slice(0, limits[field])]),
  ) as OrgDetails;

  if (!values.name) return NextResponse.json({ error: "Organization name is required" }, { status: 400 });
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  if (values.website && /\s/.test(values.website)) return NextResponse.json({ error: "Enter a valid website" }, { status: 400 });

  const by = session.user.name ?? session.user.email ?? "Admin";
  for (const field of Object.keys(orgKeys) as (keyof OrgDetails)[]) {
    await dataService.saveSetting(orgKeys[field], values[field], by);
  }
  return NextResponse.json({ organization: values });
}
