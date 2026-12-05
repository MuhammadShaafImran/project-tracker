"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, LogoMark } from "@/components/icons";
import { logoutAction } from "@/app/actions/auth";
import type { NavSection } from "@/lib/nav";
import { BREADCRUMB_LABELS } from "@/lib/nav";
import { ROLE_LABEL, type Role } from "@/lib/constants";

type ShellUser = {
  name: string;
  email: string;
  role: Role;
  initials: string;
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
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const segments = pathname.split("/").filter(Boolean);
  const crumbs = segments
    .map((segment) => BREADCRUMB_LABELS[segment] ?? "Detail")
    .filter((label, index, list) => list.indexOf(label) === index);

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="shell">
      {open ? (
        <button className="scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />
      ) : null}

      <aside className="sidebar" data-open={open} aria-label="Primary navigation">
        <Link href="/dashboard" className="sidebar-brand">
          <span className="brand-mark">
            <LogoMark size={18} />
          </span>
          <span className="brand-text">
            <span className="brand-name">Intern Platform</span>
            <span className="brand-sub">Programme workspace</span>
          </span>
        </Link>

        {sections.map((section) => (
          <nav key={section.title} aria-label={section.title}>
            <p className="nav-section">{section.title}</p>
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                data-active={isActive(item.href)}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                <Icon name={item.icon} className="nav-icon" />
                <span>{item.label}</span>
                {item.href === "/notifications" && unread > 0 ? (
                  <span className="nav-count">{unread > 9 ? "9+" : unread}</span>
                ) : null}
              </Link>
            ))}
          </nav>
        ))}

        <div className="sidebar-footer">
          <div className="row" style={{ gap: 8, padding: "0 4px 10px" }}>
            <span className="avatar">{user.initials}</span>
            <span style={{ minWidth: 0 }}>
              <span className="list-title" style={{ display: "block" }}>
                {user.name}
              </span>
              <span className="list-meta">{ROLE_LABEL[user.role]}</span>
            </span>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="nav-link" style={{ width: "100%", border: 0, background: "none", cursor: "pointer" }}>
              <Icon name="logout" className="nav-icon" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button
            className="menu-button"
            aria-label="Open navigation"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" size={18} />
          </button>

          <div className="topbar-crumbs">
            <Link href="/dashboard" aria-label="Workspace home" style={{ display: "flex", color: "rgba(0,0,0,0.4)" }}>
              <Icon name="building" size={15} />
            </Link>
            {crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`} className="row" style={{ gap: 8 }}>
                <span aria-hidden="true" style={{ color: "rgba(0,0,0,0.24)" }}>
                  /
                </span>
                {index === crumbs.length - 1 ? <strong>{crumb}</strong> : <span>{crumb}</span>}
              </span>
            ))}
          </div>

          <div className="topbar-actions">
            <Link href="/notifications" className="btn btn-ghost btn-sm" aria-label="Notifications" style={{ position: "relative" }}>
              <Icon name="bell" size={16} />
              {unread > 0 ? (
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    width: 7,
                    height: 7,
                    borderRadius: 9999,
                    background: "#0075DE",
                    border: "1.5px solid #fff",
                  }}
                />
              ) : null}
            </Link>
            <span className="chip" style={{ gap: 8 }}>
              <span className="avatar" style={{ width: 20, height: 20, flexBasis: 20, fontSize: 10, border: 0, background: "#F6F5F4" }}>
                {user.initials}
              </span>
              <span style={{ fontSize: 12 }}>{ROLE_LABEL[user.role]}</span>
            </span>
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
