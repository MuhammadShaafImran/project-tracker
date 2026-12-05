import type { Role } from "@/lib/constants";

export type NavItem = { href: string; label: string; icon: string };
export type NavSection = { title: string; items: NavItem[] };

/** Sidebar navigation, scoped by role. Pure so client components can import it. */
export function navSections(role: Role): NavSection[] {
  const overview: NavSection = {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "grid" },
      { href: "/notifications", label: "Notifications", icon: "bell" },
    ],
  };

  const work: NavSection = {
    title: "Work",
    items: [
      { href: "/projects", label: "Projects", icon: "layers" },
      { href: "/tasks", label: "Tasks", icon: "check" },
    ],
  };

  const people: NavSection = {
    title: "People ops",
    items: [
      { href: "/interns", label: "Interns", icon: "users" },
      { href: "/attendance", label: "Attendance", icon: "clock" },
      { href: "/leave", label: "Leave", icon: "calendar" },
      { href: "/performance", label: "Performance", icon: "star" },
    ],
  };

  const insights: NavSection = {
    title: "Insights",
    items: [{ href: "/reports", label: "Reports", icon: "report" }],
  };

  if (role === "INTERN") {
    return [
      overview,
      work,
      { title: "People ops", items: people.items.slice(1) },
      insights,
    ];
  }

  return [overview, work, people, insights];
}

export const BREADCRUMB_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  interns: "Interns",
  projects: "Projects",
  tasks: "Tasks",
  attendance: "Attendance",
  leave: "Leave",
  performance: "Performance",
  reports: "Reports",
  notifications: "Notifications",
  new: "New",
  edit: "Edit",
};
