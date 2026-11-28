import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";
import { canAccessPath } from "@/lib/permissions";

const { auth } = NextAuth(authConfig);

const publicRoutes = ["/login", "/api/auth", "/api/reports/daily-email", "/api/pms/auto-create-tickets"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  if (publicRoutes.some((route) => pathname.startsWith(route))) return;

  if (!req.auth?.user) {
    if (pathname.startsWith("/api")) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const url = new URL("/login", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", `${pathname}${req.nextUrl.search}`);
    return Response.redirect(url);
  }

  // API routes enforce their own permissions; this only guards pages.
  if (!pathname.startsWith("/api") && pathname !== "/dashboard" && !canAccessPath(pathname, req.auth.user.role)) {
    return Response.redirect(new URL("/dashboard", req.nextUrl.origin));
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|webmanifest|js)$).*)"],
};
