"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canScoreIntern } from "@/lib/rbac";
import { intInRange, oneOf, optionalText, text } from "@/lib/form";
import { REVIEW_PERIODS } from "@/lib/constants";

function refresh() {
  for (const path of ["/performance", "/dashboard", "/interns", "/reports"]) revalidatePath(path);
}

export async function createReviewAction(formData: FormData) {
  const user = await requireUser();
  const internId = text(formData, "internId");
  if (!(await canScoreIntern(user, internId))) {
    throw new Error("You can only score interns on your own team.");
  }

  const periodLabel = text(formData, "periodLabel");
  if (!periodLabel) redirect("/performance?error=missing");

  const intern = await db.internProfile.findUnique({ where: { id: internId }, select: { id: true } });
  if (!intern) throw new Error("Intern not found.");

  const isFinal = text(formData, "isFinal") === "on";

  await db.performanceReview.create({
    data: {
      internId,
      reviewerId: user.id,
      period: oneOf(formData, "period", REVIEW_PERIODS, "MONTHLY"),
      periodLabel,
      quality: intInRange(formData, "quality", 1, 5, 3),
      timeliness: intInRange(formData, "timeliness", 1, 5, 3),
      communication: intInRange(formData, "communication", 1, 5, 3),
      initiative: intInRange(formData, "initiative", 1, 5, 3),
      attendance: intInRange(formData, "attendance", 1, 5, 3),
      comment: optionalText(formData, "comment"),
      isFinal,
    },
  });

  refresh();
}
