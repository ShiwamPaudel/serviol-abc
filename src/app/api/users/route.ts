import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hashPassword } from "@/lib/password";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import { uniqueCompactId } from "@/lib/utils";

// Admin and Viewer logins. Engineer logins are created with their profile in /api/engineers.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const body = (await request.json()) as { name?: string; email?: string; password?: string; role?: string };
  const name = body.name?.trim().slice(0, 120) ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const role = body.role === "Admin" ? "Admin" : "Viewer";

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Name and a valid email are required" }, { status: 400 });
  }
  if (password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });

  const users = await dataService.users();
  if (users.some((user) => user.Email.toLowerCase() === email)) {
    return NextResponse.json({ error: "A user with this email already exists" }, { status: 409 });
  }

  await dataService.createUser({
    UserID: uniqueCompactId("USR", users.map((user) => user.UserID)),
    Name: name,
    Email: email,
    PasswordHash: hashPassword(password),
    Role: role,
    EngineerID: "",
    ActiveStatus: "Active",
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
