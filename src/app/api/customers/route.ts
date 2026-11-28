import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { parseCustomerInput } from "@/lib/customer-input";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import { uniqueCompactId } from "@/lib/utils";
import type { Customer } from "@/types/service";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const parsed = parseCustomerInput((await request.json()) as Partial<Customer>);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const customers = await dataService.customers();
  if (customers.some((item) => item.NameOfCustomer.toLowerCase() === parsed.data.NameOfCustomer.toLowerCase())) {
    return NextResponse.json({ error: "An institution with this name already exists" }, { status: 409 });
  }

  const customer: Customer = {
    CustomerID: uniqueCompactId("CUS", customers.map((item) => item.CustomerID)),
    ...parsed.data,
  };
  await dataService.createCustomer(customer);
  return NextResponse.json({ customer }, { status: 201 });
}
