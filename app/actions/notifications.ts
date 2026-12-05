"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { text } from "@/lib/form";
import { runNotificationScan } from "@/lib/jobs";

function refresh() {
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function markNotificationReadAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData, "notificationId");
  await db.notification.updateMany({
    where: { id, userId: user.id },
    data: { readAt: new Date() },
  });
  refresh();
}

export async function markAllReadAction() {
  const user = await requireUser();
  await db.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  refresh();
}

/** The manual trigger for the scheduled reminder pass. HR only. */
export async function runScanAction() {
  const user = await requireUser();
  if (user.role !== "HR") throw new Error("Only HR can run the reminder scan.");
  await runNotificationScan();
  refresh();
}
