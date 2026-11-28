import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { parseCustomerInput } from "@/lib/customer-input";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import type { Customer } from "@/types/service";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  return null;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { customerId } = await params;
  const customers = await dataService.customers();
  if (!customers.some((item) => item.CustomerID === customerId)) {
    return NextResponse.json({ error: "Institution not found" }, { status: 404 });
  }

  const parsed = parseCustomerInput((await request.json()) as Partial<Customer>);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const duplicate = customers.find(
    (item) => item.CustomerID !== customerId && item.NameOfCustomer.toLowerCase() === parsed.data.NameOfCustomer.toLowerCase(),
  );
  if (duplicate) return NextResponse.json({ error: "Another institution already uses this name" }, { status: 409 });

  const customer = await dataService.updateCustomer(customerId, parsed.data);
  return NextResponse.json({ customer });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { customerId } = await params;
  const [installations, tickets] = await Promise.all([dataService.installations(), dataService.tickets()]);
  const machineCount = installations.filter((item) => item.CustomerID === customerId).length;
  const ticketCount = tickets.filter((item) => item.CustomerID === customerId).length;
  if (machineCount || ticketCount) {
    return NextResponse.json(
      { error: `This institution has ${machineCount} machine(s) and ${ticketCount} ticket(s). Remove those first.` },
      { status: 409 },
    );
  }

  await dataService.deleteCustomer(customerId);
  return NextResponse.json({ ok: true });
}
