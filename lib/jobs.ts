import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { addDays, daysBetween, startOfDay } from "@/lib/format";

export type ScanResult = {
  ranAt: string;
  created: number;
  checks: { label: string; count: number }[];
};

/**
 * The scheduled reminder pass. Called by an HR user from Notifications, or by a
 * cron worker hitting `/api/cron/notifications` with CRON_SECRET.
 *
 * Every check is idempotent for the day: notify() skips a duplicate that was
 * already created today.
 */
export async function runNotificationScan(now: Date = new Date()): Promise<ScanResult> {
  const today = startOfDay(now);
  const soon = addDays(today, 3);
  const in30 = addDays(today, 30);

  const checks: { label: string; count: number }[] = [];
  let created = 0;

  const countBefore = await db.notification.count();

  // 1. Tasks due within three days, and 2. overdue tasks.
  const openTasks = await db.task.findMany({
    where: { status: { not: "DONE" }, dueDate: { not: null } },
    include: {
      assignee: { select: { userId: true, user: { select: { name: true } } } },
      project: { select: { title: true } },
    },
  });

  let dueSoon = 0;
  let overdue = 0;
  for (const task of openTasks) {
    if (!task.assignee || !task.dueDate) continue;
    const due = startOfDay(task.dueDate);
    if (due.getTime() === today.getTime() || (due > today && due <= soon)) {
      dueSoon += 1;
      await notify({
        userId: task.assignee.userId,
        type: "TASK_DUE_SOON",
        title: `Task due soon: ${task.title}`,
        body: `${task.project.title} · due ${due.toISOString().slice(0, 10)}`,
      });
    } else if (due < today) {
      overdue += 1;
      await notify({
        userId: task.assignee.userId,
        type: "TASK_OVERDUE",
        title: `Task overdue: ${task.title}`,
        body: `${task.project.title} · was due ${due.toISOString().slice(0, 10)} (${daysBetween(due, today)} days ago)`,
      });
    }
  }
  checks.push({ label: "Tasks due soon", count: dueSoon });
  checks.push({ label: "Tasks overdue", count: overdue });

  // 3. Projects past their expected completion date.
  const lateProjects = await db.project.findMany({
    where: { status: { in: ["NOT_STARTED", "IN_PROGRESS", "ON_HOLD"] }, expectedEndDate: { lt: today } },
    include: { lead: { select: { id: true, name: true } } },
  });
  const hrUsers = await db.user.findMany({ where: { role: "HR", isActive: true }, select: { id: true } });
  for (const project of lateProjects) {
    await notify({
      userId: project.leadId,
      type: "PROJECT_OVERDUE",
      title: `Project overdue: ${project.title}`,
      body: `Expected ${project.expectedEndDate.toISOString().slice(0, 10)}. Review the pipeline and update the status.`,
    });
    for (const hr of hrUsers) {
      await notify({
        userId: hr.id,
        type: "PROJECT_OVERDUE",
        title: `Project overdue: ${project.title}`,
        body: `Lead ${project.lead.name} · expected ${project.expectedEndDate.toISOString().slice(0, 10)}.`,
      });
    }
  }
  checks.push({ label: "Projects past expected date", count: lateProjects.length });

  // 4. Internships ending within 30 days.
  const ending = await db.internProfile.findMany({
    where: {
      status: "ACTIVE",
      completionDate: { not: null, lte: in30, gte: today },
    },
    include: {
      user: { select: { id: true, name: true } },
      mentor: { select: { id: true } },
      assignments: { select: { project: { select: { leadId: true } } } },
    },
  });
  for (const intern of ending) {
    const recipients = new Set<string>([intern.user.id]);
    if (intern.mentorId) recipients.add(intern.mentorId);
    // HR and every project lead the intern works with hear about the ending.
    for (const assignment of intern.assignments) recipients.add(assignment.project.leadId);
    for (const hr of hrUsers) recipients.add(hr.id);
    for (const userId of recipients) {
      await notify({
        userId,
        type: "INTERNSHIP_ENDING",
        title: `Internship ending soon: ${intern.user.name}`,
        body: `Completion date ${intern.completionDate?.toISOString().slice(0, 10)}. Schedule the final review and completion report.`,
      });
    }
  }
  checks.push({ label: "Internships ending in 30 days", count: ending.length });

  // 5. Attendance missing for today (no record or an open punch).
  const activeInterns = await db.internProfile.findMany({
    where: { status: "ACTIVE" },
    include: { user: { select: { id: true, name: true } } },
  });
  let missing = 0;
  for (const intern of activeInterns) {
    const record = await db.attendanceRecord.findUnique({
      where: { internId_date: { internId: intern.id, date: today } },
    });
    if (!record) {
      missing += 1;
      await notify({
        userId: intern.user.id,
        type: "ATTENDANCE_MISSING",
        title: "Attendance not recorded today",
        body: "You have not checked in. Open Attendance to check in, or request leave.",
      });
    } else if (record.checkIn && !record.checkOut) {
      await notify({
        userId: intern.user.id,
        type: "ATTENDANCE_MISSING",
        title: "Check-out still open",
        body: `Checked in at ${record.checkIn.toISOString().slice(11, 16)} UTC and have not checked out.`,
      });
      await db.attendanceRecord.update({ where: { id: record.id }, data: { missedCheckout: true } });
    }
  }
  checks.push({ label: "Interns without attendance", count: missing });

  const countAfter = await db.notification.count();
  created = countAfter - countBefore;

  return { ranAt: new Date().toISOString(), created, checks };
}
