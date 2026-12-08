"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, LogoMark } from "@/components/icons";
import { logoutAction } from "@/app/actions/auth";
import type { NavSection } from "@/lib/nav";
import { ROLE_LABEL, type Role } from "@/lib/constants";

type ShellUser = {
  name: string;
  email: string;
  role: Role;
  initials: string;
};

/** The one thing each role most often creates, for the header's round + button. */
const CREATE_HREF: Record<Role, string> = {
  HR: "/interns/new",
  LEAD: "/projects/new",
  CEO: "/reports",
  INTERN: "/tasks",
};

export function Shell({
  user,
  sections,
  unread,
  children,
}: {
  user: ShellUser;
  sections: NavSection[];
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const items = sections.flatMap((section) => section.items);

  return (
    <div className="shell">
      <div className="app-frame">
        <header className="topnav">
          <Link href="/dashboard" className="topnav-brand">
            <span className="brand-mark">
              <LogoMark size={17} />
            </span>
            <span className="brand-name">Teams</span>
          </Link>

          <nav className="topnav-nav" aria-label="Primary navigation">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="topnav-link"
                data-active={isActive(item.href)}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="topnav-actions">
            <Link href="/notifications" className="topnav-round" aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}>
              <Icon name="bell" size={16} />
              {unread > 0 ? <span className="topnav-dot" aria-hidden="true" /> : null}
            </Link>
            <Link
              href={CREATE_HREF[user.role]}
              className="topnav-add"
              aria-label={user.role === "HR" ? "Add intern" : user.role === "LEAD" ? "New project" : "Open reports"}
              title={user.role === "HR" ? "Add intern" : user.role === "LEAD" ? "New project" : "Open reports"}
            >
              <Icon name="plus" size={17} />
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="topnav-avatar"
                title={`${user.name} · ${ROLE_LABEL[user.role]} — sign out`}
                aria-label={`${user.name}, ${ROLE_LABEL[user.role]}. Sign out`}
              >
                {user.initials}
              </button>
            </form>
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
