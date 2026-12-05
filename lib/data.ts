import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { scopedInternIds, seesEverything } from "@/lib/rbac";
import { addDays, hoursBetween, startOfDay } from "@/lib/format";

/** Monday 00:00 UTC of the week containing `now`. */
export function startOfWeek(now: Date = new Date()): Date {
  const today = startOfDay(now);
  const weekday = today.getUTCDay();
  return addDays(today, weekday === 0 ? -6 : 1 - weekday);
}

export type AttendanceTotals = {
  hours: number;
  present: number;
  absent: number;
  leave: number;
  missing: number;
  missedCheckouts: number;
};

export function summariseAttendance(
  records: { status: string; checkIn: Date | null; checkOut: Date | null; missedCheckout: boolean }[],
): AttendanceTotals {
  const totals: AttendanceTotals = {
    hours: 0,
    present: 0,
    absent: 0,
    leave: 0,
    missing: 0,
    missedCheckouts: 0,
  };
  for (const record of records) {
    if (record.status === "PRESENT") {
      totals.present += 1;
      if (record.checkIn && record.checkOut) {
        totals.hours += hoursBetween(record.checkIn, record.checkOut);
      }
      if (!record.checkIn) totals.missing += 1;
    } else if (record.status === "ABSENT") {
      totals.absent += 1;
    } else if (record.status === "LEAVE") {
      totals.leave += 1;
    }
    if (record.missedCheckout || (record.checkIn && !record.checkOut)) totals.missedCheckouts += 1;
  }
  totals.hours = Math.round(totals.hours * 10) / 10;
  return totals;
}

/** Interns this user may see, with the relational data the lists need. */
export async function internRoster(
  user: SessionUser,
  filters: { status?: string; paid?: string; search?: string; mentorId?: string } = {},
) {
  const scope = await scopedInternIds(user);
  const where: Prisma.InternProfileWhereInput = {};

  if (scope !== "all") where.id = { in: scope };
  if (filters.status) where.status = filters.status;
  if (filters.paid === "paid") where.paid = true;
  if (filters.paid === "unpaid") where.paid = false;
  if (filters.mentorId) where.mentorId = filters.mentorId;

  if (filters.search) {
    const search = filters.search;
    where.AND = [
      {
        OR: [
          { user: { name: { contains: search } } },
          { university: { contains: search } },
          { degree: { contains: search } },
          { skills: { contains: search } },
        ],
      },
    ];
  }

  return db.internProfile.findMany({
    where,
    include: {
      user: { select: { id: true, name: true, email: true } },
      mentor: { select: { id: true, name: true } },
      assignments: {
        include: { project: { select: { id: true, title: true, status: true } } },
      },
      attendance: {
        where: { date: { gte: startOfWeek() } },
        orderBy: { date: "desc" },
      },
      reviews: { where: { isFinal: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: [{ status: "asc" }, { joiningDate: "desc" }],
  });
}

export type RosterIntern = Awaited<ReturnType<typeof internRoster>>[number];

/** Projects visible to this user, with milestones, tasks and team. */
export async function projectBoard(user: SessionUser) {
  const where: Prisma.ProjectWhereInput = {};

  if (!seesEverything(user)) {
    if (user.role === "INTERN" && user.internProfile) {
      where.assignments = { some: { internId: user.internProfile.id } };
    } else if (user.role === "LEAD") {
      const scope = await scopedInternIds(user);
      where.OR = [
        { leadId: user.id },
        ...(scope === "all" ? [] : [{ assignments: { some: { internId: { in: scope } } } }]),
      ];
    } else {
      where.id = "none";
    }
  }

  return db.project.findMany({
    where,
    include: {
      lead: { select: { id: true, name: true } },
      assignments: { include: { intern: { include: { user: { select: { id: true, name: true } } } } } },
      milestones: {
        include: { tasks: true },
        orderBy: { position: "asc" },
      },
      tasks: true,
    },
    orderBy: [{ status: "asc" }, { expectedEndDate: "asc" }],
  });
}

export type BoardProject = Awaited<ReturnType<typeof projectBoard>>[number];

/** Open tasks assigned to this intern's user, with their project context. */
export async function myTasks(internId: string) {
  return db.task.findMany({
    where: { assigneeId: internId },
    include: {
      project: { select: { id: true, title: true, lead: { select: { name: true } } } },
      milestone: { select: { id: true, title: true } },
    },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });
}

export async function pendingLeaveFor(user: SessionUser) {
  const scope = await scopedInternIds(user);
  if (user.role === "INTERN" || scope === "all") return [];
  if (user.role !== "LEAD") return [];
  return db.leaveRequest.findMany({
    where: { status: "PENDING", internId: { in: scope } },
    include: { intern: { include: { user: { select: { name: true } } } } },
    orderBy: { startDate: "asc" },
  });
}
