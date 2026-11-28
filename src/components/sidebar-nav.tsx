"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActivePath, visibleNavItems } from "@/components/nav-items";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/service";

const groups = ["Work", "Equipment", "Team"] as const;

export function SidebarNav({ role }: { role?: UserRole }) {
  const pathname = usePathname();
  const items = visibleNavItems(role);

  return (
    <nav className="flex-1 overflow-y-auto px-3 pb-4">
      {groups.map((group) => {
        const groupItems = items.filter((item) => item.group === group);
        if (!groupItems.length) return null;
        return (
          <div key={group} className="mt-6 first:mt-2">
            <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wide text-sidebar-muted/80">{group}</p>
            <ul className="flex flex-col gap-0.5">
              {groupItems.map((item) => {
                const active = isActivePath(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150",
                        active ? "bg-sidebar-active font-medium text-white" : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-fg",
                      )}
                    >
                      {active ? <span className="absolute left-0 top-2 h-5 w-0.5 rounded-full bg-signal" aria-hidden /> : null}
                      <item.icon className={cn("size-4 shrink-0", active ? "text-signal" : "text-sidebar-muted")} strokeWidth={1.75} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
