import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { CalendarModeSync } from "@/components/calendar-mode-sync";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { NotificationPanel } from "@/components/notification-panel";
import { SidebarNav } from "@/components/sidebar-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { ORG_NAME } from "@/lib/brand";
import { getCalendarMode } from "@/lib/calendar-mode";

function Logo({ className }: { className?: string }) {
  return (
    <Image src="/serviol-logo.png" alt="Serviol" width={640} height={168} priority className={className} />
  );
}

export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { name, email, role } = session.user;
  const initial = (name || email || "U").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <CalendarModeSync mode={getCalendarMode()} />
      <aside className="hidden border-r border-line bg-surface lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">
          <Link href="/dashboard" className="flex h-16 items-center px-6">
            <Logo className="h-7 w-auto" />
          </Link>
          <SidebarNav role={role} />
          <div className="border-t border-line p-3">
            <Link href="/profile" className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-raised">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-sm font-medium text-fg-2">{initial}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-fg">{name ?? "Profile"}</span>
                <span className="block truncate text-xs text-fg-3">{role} · {ORG_NAME}</span>
              </span>
            </Link>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur lg:bg-page/80">
          <div className="flex h-14 items-center justify-between gap-4 px-4 lg:h-16 lg:px-8">
            <Link href="/dashboard" className="lg:hidden">
              <Logo className="h-6 w-auto" />
            </Link>
            <span className="hidden text-sm text-fg-3 lg:block">{ORG_NAME}</span>
            <div className="flex items-center gap-2">
              <NotificationPanel />
              <form
                className="hidden lg:block"
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/login" });
                }}
              >
                <SignOutButton />
              </form>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-8">{children}</main>
      </div>

      <MobileTabBar role={role} userName={name} />
    </div>
  );
}
