import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { canViewAll, isAdmin } from "@/lib/permissions";

/** Every settings tab is visible to Admin and Viewer; only Admin can change anything. */
export async function settingsAccess() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canViewAll(session.user.role)) redirect("/dashboard");
  return { user: session.user, canEdit: isAdmin(session.user.role) };
}
