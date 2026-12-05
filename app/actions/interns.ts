"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { canWriteInternRecords } from "@/lib/rbac";
import { checkbox, intInRange, oneOf, optionalText, text } from "@/lib/form";
import { parseDateInput } from "@/lib/format";
import { ENGAGEMENTS, INTERN_STATUSES } from "@/lib/constants";

function refresh(extra: string[] = []) {
  for (const path of ["/dashboard", "/interns", "/reports", ...extra]) revalidatePath(path);
}

export async function createInternAction(formData: FormData) {
  const user = await requireUser();
  if (!canWriteInternRecords(user)) throw new Error("Only HR can create intern accounts.");

  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const password = text(formData, "password");
  const joiningDate = parseDateInput(text(formData, "joiningDate"));
  const completionDate = parseDateInput(text(formData, "completionDate"));
  const status = oneOf(formData, "status", INTERN_STATUSES, "ACTIVE");

  if (!name || !email || password.length < 8 || !joiningDate) {
    redirect("/interns/new?error=missing");
  }
  if (completionDate && completionDate < joiningDate) {
    redirect("/interns/new?error=dates");
  }

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) redirect("/interns/new?error=email");

  const created = await db.user.create({
    data: {
      name,
      email,
      role: "INTERN",
      passwordHash: await hashPassword(password),
      internProfile: {
        create: {
          joiningDate,
          completionDate,
          hoursPerWeek: intInRange(formData, "hoursPerWeek", 1, 80, 40),
          engagement: oneOf(formData, "engagement", ENGAGEMENTS, "FULL_TIME"),
          paid: checkbox(formData, "paid"),
          university: optionalText(formData, "university"),
          degree: optionalText(formData, "degree"),
          phone: optionalText(formData, "phone"),
          skills: optionalText(formData, "skills"),
          mentorId: optionalText(formData, "mentorId"),
          emergencyContact: optionalText(formData, "emergencyContact"),
          notes: optionalText(formData, "notes"),
          status,
        },
      },
    },
    include: { internProfile: true },
  });

  refresh();
  redirect(`/interns/${created.internProfile!.id}`);
}

export async function updateInternAction(formData: FormData) {
  const user = await requireUser();
  if (!canWriteInternRecords(user)) throw new Error("Only HR can edit intern records.");

  const internId = text(formData, "internId");
  const profile = await db.internProfile.findUnique({ where: { id: internId }, include: { user: true } });
  if (!profile) throw new Error("Intern not found.");

  const joiningDate = parseDateInput(text(formData, "joiningDate"));
  const completionDate = parseDateInput(text(formData, "completionDate"));
  if (!joiningDate) redirect(`/interns/${internId}/edit?error=dates`);
  if (completionDate && completionDate < joiningDate) redirect(`/interns/${internId}/edit?error=dates`);

  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const password = text(formData, "password");

  if (!name || !email) redirect(`/interns/${internId}/edit?error=missing`);

  const emailOwner = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (emailOwner && emailOwner.id !== profile.userId) {
    redirect(`/interns/${internId}/edit?error=email`);
  }

  await db.user.update({
    where: { id: profile.userId },
    data: {
      name,
      email,
      ...(password.length >= 8 ? { passwordHash: await hashPassword(password) } : {}),
    },
  });

  await db.internProfile.update({
    where: { id: internId },
    data: {
      joiningDate,
      completionDate,
      hoursPerWeek: intInRange(formData, "hoursPerWeek", 1, 80, profile.hoursPerWeek),
      engagement: oneOf(formData, "engagement", ENGAGEMENTS, "FULL_TIME"),
      paid: checkbox(formData, "paid"),
      university: optionalText(formData, "university"),
      degree: optionalText(formData, "degree"),
      phone: optionalText(formData, "phone"),
      skills: optionalText(formData, "skills"),
      mentorId: optionalText(formData, "mentorId"),
      emergencyContact: optionalText(formData, "emergencyContact"),
      status: oneOf(formData, "status", INTERN_STATUSES, "ACTIVE"),
      notes: optionalText(formData, "notes"),
    },
  });

  refresh([`/interns/${internId}`]);
  redirect(`/interns/${internId}`);
}

export async function setInternStatusAction(formData: FormData) {
  const user = await requireUser();
  if (!canWriteInternRecords(user)) throw new Error("Only HR can change intern status.");

  const internId = text(formData, "internId");
  const status = oneOf(formData, "status", INTERN_STATUSES, "ACTIVE");
  const profile = await db.internProfile.findUnique({ where: { id: internId } });
  if (!profile) throw new Error("Intern not found.");

  await db.internProfile.update({
    where: { id: internId },
    data: {
      status,
      completionDate:
        status === "ACTIVE"
          ? profile.completionDate
          : profile.completionDate ?? new Date(),
    },
  });

  refresh([`/interns/${internId}`]);
}

export async function deleteInternAction(formData: FormData) {
  const user = await requireUser();
  if (!canWriteInternRecords(user)) throw new Error("Only HR can delete intern records.");

  const internId = text(formData, "internId");
  const profile = await db.internProfile.findUnique({ where: { id: internId } });
  if (!profile) throw new Error("Intern not found.");

  // Deleting the account cascades to the profile, assignments, attendance and reviews.
  await db.user.delete({ where: { id: profile.userId } });

  refresh();
  redirect("/interns");
}
