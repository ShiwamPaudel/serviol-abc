"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const settingsTabs = [
  ["organization", "Organization"],
  ["reports", "Service reports"],
  ["sms", "SMS alerts"],
  ["email", "Email"],
  ["calendar", "Calendar"],
  ["appearance", "Appearance"],
  ["accounts", "Accounts"],
  ["institutions", "Institutions"],
  ["models", "Device models"],
  ["installations", "Installations"],
  ["system", "System"],
] as const;

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav className="no-scrollbar -mx-4 overflow-x-auto border-b border-line px-4 lg:mx-0 lg:px-0" aria-label="Settings">
      <ul className="flex gap-1">
        {settingsTabs.map(([id, label]) => {
          const href = `/settings/${id}`;
          const active = pathname === href;
          return (
            <li key={id}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative block whitespace-nowrap px-3 pb-2.5 pt-1.5 text-sm",
                  active ? "font-medium text-fg" : "text-fg-3 hover:text-fg",
                )}
              >
                {label}
                {active ? <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-fg" aria-hidden /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
