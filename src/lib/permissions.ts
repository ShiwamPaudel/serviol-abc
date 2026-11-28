import type { UserRole } from "@/types/service";

/** Can create, edit and delete records. */
export function isAdmin(role?: UserRole | null) {
  return role === "Admin";
}

/** Sees every record (Admin and the read-only Viewer). Engineers see only their own work. */
export function canViewAll(role?: UserRole | null) {
  return role === "Admin" || role === "Viewer";
}

const writePaths = [
  "/customers/new",
  "/device-models/new",
  "/machines/new",
  "/tickets/new",
  "/contracts/new",
  "/engineers/new",
];

const managementPaths = ["/settings", "/engineers", "/contracts", "/pms", "/followups", "/customers", "/device-models", "/machines/new", "/tickets/new"];

function matches(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function canAccessPath(pathname: string, role?: UserRole | null) {
  if (isAdmin(role)) return true;
  if (role === "Viewer") {
    if (/^\/(tickets|customers)\/[^/]+\/edit$/.test(pathname)) return false;
    return !writePaths.some((path) => matches(pathname, path));
  }
  if (/^\/tickets\/[^/]+\/edit$/.test(pathname)) return false;
  return !managementPaths.some((path) => matches(pathname, path));
}
