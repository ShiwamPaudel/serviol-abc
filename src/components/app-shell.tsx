import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { CalendarModeSync } from "@/components/calendar-mode-sync";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { NotificationPanel } from "@/components/notification-panel";
import { SidebarNav } from "@/components/sidebar-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { getCalendarMode } from "@/lib/calendar-mode";
import { orgDetails } from "@/lib/settings";

/** Colour logo on light backgrounds; the white logo on the navy sidebar and in dark mode. */
function Logo({ className, onDark }: { className?: string; onDark?: boolean }) {
  if (onDark) return <Image src="/serviol-logo-white.png" alt="Serviol" width={640} height={168} priority className={className} />;
  return (
    <>
      <Image src="/serviol-logo.png" alt="Serviol" width={640} height={168} priority className={`${className ?? ""} dark:hidden`} />
      <Image src="/serviol-logo-white.png" alt="Serviol" width={640} height={168} priority className={`${className ?? ""} hidden dark:block`} />
    </>
  );
}

export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { name, email, role } = session.user;
  const orgName = (await orgDetails()).name;
  const initial = (name || email || "U").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <CalendarModeSync mode={getCalendarMode()} />
      <aside className="hidden bg-sidebar text-sidebar-fg lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">
          <Link href="/dashboard" className="flex h-16 items-center px-6">
            <Logo className="h-7 w-auto" onDark />
          </Link>
          <SidebarNav role={role} />
          <div className="border-t border-sidebar-line p-3">
            <Link href="/profile" className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-sidebar-hover">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-signal text-sm font-medium text-[#0b2a36]">{initial}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-sidebar-fg">{name ?? "Profile"}</span>
                <span className="block truncate text-xs text-sidebar-muted">{role} · {orgName}</span>
              </span>
            </Link>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur lg:bg-surface/80">
          <div className="flex h-14 items-center justify-between gap-4 px-4 lg:h-16 lg:px-8">
            <Link href="/dashboard" className="lg:hidden">
              <Logo className="h-6 w-auto" />
            </Link>
            <span className="hidden text-sm text-fg-3 lg:block">{orgName}</span>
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
