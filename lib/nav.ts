import type { Role } from "@/lib/constants";

export type NavItem = { href: string; label: string; icon: string };
export type NavSection = { title: string; items: NavItem[] };

const overview = (label = "Dashboard"): NavSection => ({
  title: "Overview",
  items: [
    { href: "/dashboard", label, icon: "grid" },
    { href: "/notifications", label: "Notifications", icon: "bell" },
  ],
});

/**
 * Sidebar navigation, scoped by role. Pure so client components can import it.
 * HR runs the programme, the CEO reads the whole company, a lead works from
 * their team outwards, and an intern only sees their own work.
 */
export function navSections(role: Role): NavSection[] {
  if (role === "HR") {
    return [
      overview("People overview"),
      {
        title: "People ops",
        items: [
          { href: "/team", label: "Team", icon: "users" },
          { href: "/interns", label: "Intern records", icon: "users" },
          { href: "/attendance", label: "Attendance", icon: "clock" },
          { href: "/leave", label: "Leave approvals", icon: "calendar" },
          { href: "/performance", label: "Performance", icon: "star" },
        ],
      },
      {
        title: "Delivery",
        items: [
          { href: "/projects", label: "Projects", icon: "layers" },
          { href: "/tasks", label: "All tasks", icon: "check" },
        ],
      },
      {
        title: "Insights",
        items: [
          { href: "/reports", label: "Reports & exports", icon: "report" },
        ],
      },
    ];
  }

  if (role === "CEO") {
    return [
      overview("Company overview"),
      {
        title: "Oversight",
        items: [
          { href: "/team", label: "Organisation", icon: "users" },
          { href: "/projects", label: "Portfolio", icon: "layers" },
          { href: "/reports", label: "Company reports", icon: "report" },
        ],
      },
      {
        title: "Read-only records",
        items: [
          { href: "/interns", label: "Intern records", icon: "users" },
          { href: "/attendance", label: "Attendance", icon: "clock" },
          { href: "/performance", label: "Performance", icon: "star" },
        ],
      },
    ];
  }

  if (role === "LEAD") {
    return [
      overview("Delivery desk"),
      {
        title: "My team",
        items: [
          { href: "/team", label: "Team board", icon: "users" },
          { href: "/interns", label: "Team members", icon: "users" },
        ],
      },
      {
        title: "My delivery",
        items: [
          { href: "/projects", label: "My projects", icon: "layers" },
          { href: "/tasks", label: "Task board", icon: "check" },
        ],
      },
      {
        title: "People ops",
        items: [
          { href: "/attendance", label: "Team attendance", icon: "clock" },
          { href: "/leave", label: "Leave requests", icon: "calendar" },
          { href: "/performance", label: "Team scores", icon: "star" },
        ],
      },
      {
        title: "Insights",
        items: [{ href: "/reports", label: "Team reports", icon: "report" }],
      },
    ];
  }

  return [
    overview("My workspace"),
    {
      title: "My work",
      items: [
        { href: "/tasks", label: "My tasks", icon: "check" },
        { href: "/projects", label: "My projects", icon: "layers" },
      ],
    },
    {
      title: "My records",
      items: [
        { href: "/attendance", label: "My attendance", icon: "clock" },
        { href: "/leave", label: "My leave", icon: "calendar" },
        { href: "/performance", label: "My score", icon: "star" },
      ],
    },
    {
      title: "Insights",
      items: [{ href: "/reports", label: "My reports", icon: "report" }],
    },
  ];
}

export const BREADCRUMB_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  team: "Team",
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
