import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import type { Role } from "@/lib/constants";

type ProjectScope = { id: string; leadId: string };

export function isHR(user: SessionUser): boolean {
  return user.role === "HR";
}

export function isCEO(user: SessionUser): boolean {
  return user.role === "CEO";
}

/** HR and the CEO have read visibility across the whole workspace. */
export function seesEverything(user: SessionUser): boolean {
  return user.role === "HR" || user.role === "CEO";
}

export function canWriteInternRecords(user: SessionUser): boolean {
  return user.role === "HR";
}

export function canManageProjects(user: SessionUser): boolean {
  return user.role === "HR" || user.role === "LEAD";
}

export function canManageAllProjects(user: SessionUser): boolean {
  return user.role === "HR";
}

/**
 * Interns, projects, attendance and scores a user may see.
 * - HR/CEO: every intern
 * - Lead: interns on a project they lead, plus interns they mentor
 * - Intern: only themselves
 */
export async function scopedInternIds(user: SessionUser): Promise<"all" | string[]> {
  if (seesEverything(user)) return "all";
  if (user.role === "INTERN") return user.internProfile ? [user.internProfile.id] : [];

  const [assignments, mentees] = await Promise.all([
    db.projectAssignment.findMany({
      where: { project: { leadId: user.id } },
      select: { internId: true },
    }),
    db.internProfile.findMany({ where: { mentorId: user.id }, select: { id: true } }),
  ]);

  return [...new Set([...assignments.map((a) => a.internId), ...mentees.map((m) => m.id)])];
}

export async function canViewIntern(user: SessionUser, internId: string): Promise<boolean> {
  if (seesEverything(user)) return true;
  const scope = await scopedInternIds(user);
  return scope === "all" || scope.includes(internId);
}

/** Only HR (and the intern themselves) may see the paid/unpaid flag. */
export function canViewPaidStatus(user: SessionUser, internUserId: string): boolean {
  if (user.role === "HR" || user.role === "CEO") return true;
  return user.id === internUserId;
}

export function canViewProject(user: SessionUser, project: ProjectScope, internIdsOnProject: string[] = []): boolean {
  if (seesEverything(user)) return true;
  if (user.role === "LEAD") {
    if (project.leadId === user.id) return true;
    // A lead can open a project their team member works on, read-only.
    return Boolean(user.internProfile && internIdsOnProject.includes(user.internProfile.id));
  }
  if (user.role === "INTERN" && user.internProfile) {
    return internIdsOnProject.includes(user.internProfile.id);
  }
  return false;
}

export function canEditProject(user: SessionUser, project: ProjectScope): boolean {
  return user.role === "HR" || (user.role === "LEAD" && project.leadId === user.id);
}

/** Project leads score their own team; HR can score anyone. */
export async function canScoreIntern(user: SessionUser, internId: string): Promise<boolean> {
  if (user.role === "HR") return true;
  if (user.role !== "LEAD") return false;
  const scope = await scopedInternIds(user);
  return scope === "all" || scope.includes(internId);
}

/** Leads approve their team first; HR can always override. */
export async function canDecideLeave(user: SessionUser, internId: string): Promise<boolean> {
  if (user.role === "HR") return true;
  if (user.role !== "LEAD") return false;
  const scope = await scopedInternIds(user);
  return scope === "all" || scope.includes(internId);
}

/** HR corrects any record; a lead corrects their team's; interns only their own punch. */
export async function canManageAttendance(user: SessionUser, internId: string): Promise<boolean> {
  if (user.role === "HR") return true;
  if (user.role === "LEAD") {
    const scope = await scopedInternIds(user);
    return scope === "all" || scope.includes(internId);
  }
  return user.internProfile?.id === internId;
}

export function navItemsFor(role: Role): { href: string; label: string; icon: string }[] {
  const overview = [
    { href: "/dashboard", label: "Dashboard", icon: "grid" },
    { href: "/notifications", label: "Notifications", icon: "bell" },
  ];
  const work = [
    { href: "/projects", label: "Projects", icon: "layers" },
    { href: "/tasks", label: "Tasks", icon: "check" },
  ];
  const people = [
    { href: "/interns", label: "Interns", icon: "users" },
    { href: "/attendance", label: "Attendance", icon: "clock" },
    { href: "/leave", label: "Leave", icon: "calendar" },
    { href: "/performance", label: "Performance", icon: "star" },
  ];
  const insights = [{ href: "/reports", label: "Reports", icon: "report" }];

  if (role === "INTERN") return [...overview, ...work, ...people.slice(1, 4).map((i) => i), ...insights];
  if (role === "LEAD") return [...overview, ...work, ...people, ...insights];
  return [...overview, ...work, ...people, ...insights];
}
