import {
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Cpu,
  FileText,
  LayoutDashboard,
  MapPinned,
  PhoneCall,
  Settings,
  Ticket,
  Users,
  Wrench,
} from "lucide-react";
import type { UserRole } from "@/types/service";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  group: "Work" | "Equipment" | "Team";
  roles?: UserRole[];
};

const managers: UserRole[] = ["Admin", "Viewer"];

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Work" },
  { href: "/tickets", label: "Tickets", icon: Ticket, group: "Work" },
  { href: "/followups", label: "Follow-ups", icon: PhoneCall, group: "Work", roles: managers },
  { href: "/planner", label: "Planner", icon: CalendarDays, group: "Work" },
  { href: "/pms", label: "PMS", icon: CalendarCheck, group: "Work", roles: managers },
  { href: "/machines", label: "Machines", icon: Cpu, group: "Equipment" },
  { href: "/service-center", label: "Service center", icon: Wrench, group: "Equipment" },
  { href: "/contracts", label: "Contracts", icon: FileText, group: "Equipment", roles: managers },
  { href: "/engineers", label: "Engineers", icon: Users, group: "Team", roles: managers },
  { href: "/attendance", label: "Attendance", icon: ClipboardCheck, group: "Team" },
  { href: "/maps", label: "Live map", icon: MapPinned, group: "Team" },
  { href: "/settings", label: "Settings", icon: Settings, group: "Team", roles: managers },
];

// The four most-used destinations per role, shown in the mobile bottom bar.
const mobileTabs: Record<UserRole, string[]> = {
  Admin: ["/dashboard", "/tickets", "/machines", "/planner"],
  Viewer: ["/dashboard", "/tickets", "/machines", "/pms"],
  Engineer: ["/dashboard", "/tickets", "/planner", "/attendance"],
};

export function visibleNavItems(role?: UserRole | null) {
  return navItems.filter((item) => !item.roles || (role && item.roles.includes(role)));
}

export function mobileNav(role?: UserRole | null) {
  const items = visibleNavItems(role);
  const tabs = mobileTabs[role ?? "Engineer"] ?? mobileTabs.Engineer;
  return {
    tabs: tabs.map((href) => items.find((item) => item.href === href)).filter((item): item is NavItem => Boolean(item)),
    more: items.filter((item) => !tabs.includes(item.href)),
  };
}

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
