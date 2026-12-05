"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canDecideLeave } from "@/lib/rbac";
import { optionalText, text } from "@/lib/form";
import { leaveDays, parseDateInput, startOfDay } from "@/lib/format";
import { notify } from "@/lib/notify";

function refresh() {
  for (const path of ["/leave", "/attendance", "/dashboard", "/notifications", "/reports"]) revalidatePath(path);
}

export async function requestLeaveAction(formData: FormData) {
  const user = await requireUser();
  const internId = user.internProfile?.id;
  if (!internId) redirect("/leave");

  const startDate = parseDateInput(text(formData, "startDate"));
  const endDate = parseDateInput(text(formData, "endDate"));
  const reason = text(formData, "reason");

  if (!startDate || !endDate || !reason) redirect("/leave?error=missing");
  if (endDate < startDate) redirect("/leave?error=dates");

  const intern = await db.internProfile.findUnique({
    where: { id: internId },
    include: {
      user: { select: { name: true } },
      mentor: { select: { id: true } },
    },
  });
  if (!intern) redirect("/leave");

  const days = leaveDays(startDate, endDate);
  await db.leaveRequest.create({
    data: { internId, startDate, endDate, days, reason, status: "PENDING" },
  });

  // The intern's lead hears first, HR can always override.
  const recipientIds = new Set<string>();
  if (intern.mentorId) recipientIds.add(intern.mentorId);
  const leadAssignments = await db.projectAssignment.findMany({
    where: { internId },
    select: { project: { select: { leadId: true } } },
  });
  for (const assignment of leadAssignments) recipientIds.add(assignment.project.leadId);
  const hrUsers = await db.user.findMany({ where: { role: "HR", isActive: true }, select: { id: true } });
  for (const hr of hrUsers) recipientIds.add(hr.id);

  for (const userId of recipientIds) {
    await notify({
      userId,
      type: "LEAVE_SUBMITTED",
      title: `Leave request from ${intern.user.name}`,
      body: `${days} day${days === 1 ? "" : "s"} · ${startDate.toISOString().slice(0, 10)} to ${endDate
        .toISOString()
        .slice(0, 10)}`,
    });
  }

  refresh();
}

export async function decideLeaveAction(formData: FormData) {
  const user = await requireUser();
  const leaveId = text(formData, "leaveId");
  const decision = text(formData, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";

  const leave = await db.leaveRequest.findUnique({
    where: { id: leaveId },
    include: { intern: { include: { user: { select: { id: true, name: true } } } } },
  });
  if (!leave) throw new Error("Leave request not found.");
  if (!(await canDecideLeave(user, leave.internId))) {
    throw new Error("You cannot decide this leave request.");
  }

  await db.leaveRequest.update({
    where: { id: leaveId },
    data: {
      status: decision,
      reviewerId: user.id,
      reviewedAt: new Date(),
      reviewNote: optionalText(formData, "reviewNote"),
    },
  });

  if (decision === "APPROVED") {
    const cursor = startOfDay(leave.startDate);
    const end = startOfDay(leave.endDate);
    while (cursor <= end) {
      const day = new Date(cursor);
      await db.attendanceRecord.upsert({
        where: { internId_date: { internId: leave.internId, date: day } },
        create: { internId: leave.internId, date: day, status: "LEAVE", note: "Approved leave" },
        update: {
          status: "LEAVE",
          checkIn: null,
          checkOut: null,
          missedCheckout: false,
          note: "Approved leave",
        },
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  await notify({
    userId: leave.intern.user.id,
    type: "LEAVE_DECIDED",
    title: `Leave ${decision.toLowerCase()}`,
    body: `${leave.startDate.toISOString().slice(0, 10)} to ${leave.endDate.toISOString().slice(0, 10)} · decided by ${user.name}`,
  });

  refresh();
}

export async function cancelLeaveAction(formData: FormData) {
  const user = await requireUser();
  const leaveId = text(formData, "leaveId");
  const leave = await db.leaveRequest.findUnique({ where: { id: leaveId } });
  if (!leave) return;
  if (leave.internId !== user.internProfile?.id) throw new Error("You can only cancel your own request.");
  if (leave.status !== "PENDING") throw new Error("Only pending requests can be cancelled.");

  await db.leaveRequest.delete({ where: { id: leaveId } });
  refresh();
}
