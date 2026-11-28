"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, MoreHorizontal, UserCircle, X } from "lucide-react";
import { isActivePath, mobileNav } from "@/components/nav-items";
import { clearServiceWorkerCache } from "@/lib/clear-service-worker-cache";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/service";

export function MobileTabBar({ role, userName }: { role?: UserRole; userName?: string | null }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const { tabs, more } = mobileNav(role);
  const moreActive = more.some((item) => isActivePath(pathname, item.href)) || pathname.startsWith("/profile");

  useEffect(() => setMoreOpen(false), [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMoreOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  return (
    <>
      {moreOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-fg/20" onClick={() => setMoreOpen(false)} />
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-line bg-surface">
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{userName ?? "Account"}</p>
                <p className="text-xs text-fg-3">{role}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="grid size-9 place-items-center rounded-lg text-fg-2 hover:bg-raised"
                aria-label="Close"
              >
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </div>
            <nav className="grid grid-cols-3 gap-2 px-4 pb-3 pt-1">
              {[...more, { href: "/profile", label: "Profile", icon: UserCircle }].map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex h-20 flex-col items-center justify-center gap-2 rounded-xl border text-xs transition-colors",
                      active ? "border-line-strong bg-raised font-medium text-fg" : "border-line text-fg-2 active:bg-raised",
                    )}
                  >
                    <item.icon className="size-5" strokeWidth={1.75} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-line px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  clearServiceWorkerCache();
                  signOut({ callbackUrl: "/login" });
                }}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-fg-2 active:bg-raised"
              >
                <LogOut className="size-4" strokeWidth={1.75} />
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden" aria-label="Main">
        <ul className="grid h-16 grid-cols-5">
          {tabs.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 whitespace-nowrap px-0.5 text-[11px] tracking-tight",
                    active ? "font-medium text-fg" : "text-fg-3",
                  )}
                >
                  <span className="relative">
                    <item.icon className="size-5" strokeWidth={active ? 2 : 1.75} />
                    {active ? <span className="absolute -right-1.5 -top-0.5 size-1.5 rounded-full bg-signal" aria-hidden /> : null}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              className={cn("flex h-full w-full flex-col items-center justify-center gap-1 text-[11px]", moreActive ? "font-medium text-fg" : "text-fg-3")}
            >
              <MoreHorizontal className="size-5" strokeWidth={1.75} />
              More
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
