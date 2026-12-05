"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canManageAttendance } from "@/lib/rbac";
import { oneOf, optionalText, text } from "@/lib/form";
import { startOfDay } from "@/lib/format";
import { ATTENDANCE_STATUSES } from "@/lib/constants";

function refresh() {
  for (const path of ["/attendance", "/dashboard", "/reports"]) revalidatePath(path);
}

export async function checkInAction() {
  const user = await requireUser();
  const internId = user.internProfile?.id;
  if (!internId) redirect("/dashboard");

  const today = startOfDay(new Date());
  const existing = await db.attendanceRecord.findUnique({
    where: { internId_date: { internId, date: today } },
  });
  if (existing?.checkIn) {
    refresh();
    return;
  }

  await db.attendanceRecord.upsert({
    where: { internId_date: { internId, date: today } },
    create: { internId, date: today, checkIn: new Date(), status: "PRESENT" },
    update: { checkIn: new Date(), status: "PRESENT", missedCheckout: false },
  });

  refresh();
}

export async function checkOutAction() {
  const user = await requireUser();
  const internId = user.internProfile?.id;
  if (!internId) redirect("/dashboard");

  const today = startOfDay(new Date());
  const existing = await db.attendanceRecord.findUnique({
    where: { internId_date: { internId, date: today } },
  });
  if (!existing?.checkIn || existing.checkOut) {
    refresh();
    return;
  }

  await db.attendanceRecord.update({
    where: { id: existing.id },
    data: { checkOut: new Date(), missedCheckout: false },
  });

  refresh();
}

export async function correctAttendanceAction(formData: FormData) {
  const user = await requireUser();
  const recordId = text(formData, "recordId");
  const record = await db.attendanceRecord.findUnique({ where: { id: recordId } });
  if (!record) throw new Error("Attendance record not found.");
  if (!(await canManageAttendance(user, record.internId))) {
    throw new Error("You cannot correct this attendance record.");
  }

  const status = oneOf(formData, "status", ATTENDANCE_STATUSES, "PRESENT");
  const checkInTime = optionalText(formData, "checkIn");
  const checkOutTime = optionalText(formData, "checkOut");

  const combine = (time: string | null): Date | null => {
    if (!time) return null;
    const [hours, minutes] = time.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    return new Date(record.date.getTime() + hours * 3_600_000 + minutes * 60_000);
  };

  const checkIn = status === "PRESENT" ? combine(checkInTime) ?? record.checkIn : null;
  const checkOut = status === "PRESENT" ? combine(checkOutTime) ?? record.checkOut : null;

  await db.attendanceRecord.update({
    where: { id: recordId },
    data: {
      status,
      checkIn,
      checkOut,
      missedCheckout: status === "PRESENT" && Boolean(checkIn) && !checkOut,
      note: optionalText(formData, "note"),
      correctedBy: user.id,
    },
  });

  refresh();
}

/** Seeds today's rows for active interns so HR can mark absences quickly. */
export async function markMissingAttendanceAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "HR") throw new Error("Only HR can mark missing attendance.");

  const internId = text(formData, "internId");
  if (!(await canManageAttendance(user, internId))) return;

  const today = startOfDay(new Date());
  await db.attendanceRecord.upsert({
    where: { internId_date: { internId, date: today } },
    create: { internId, date: today, status: "ABSENT", note: "Marked absent by HR" },
    update: { status: "ABSENT", note: "Marked absent by HR" },
  });

  refresh();
}
