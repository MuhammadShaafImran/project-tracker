import { db } from "@/lib/db";
import { computeProgress } from "@/lib/progress";
import { ENGAGEMENT_LABEL, type Engagement } from "@/lib/constants";
import { hoursBetween, reviewAverage } from "@/lib/format";

/** Everything a completion report needs, in one query. */
export async function completionReportData(internId: string) {
  const intern = await db.internProfile.findUnique({
    where: { id: internId },
    include: {
      user: { select: { name: true, email: true } },
      mentor: { select: { name: true } },
      assignments: {
        include: {
          project: {
            include: {
              lead: { select: { name: true } },
              milestones: { include: { tasks: true } },
              tasks: true,
            },
          },
        },
      },
      attendance: true,
      reviews: { orderBy: { createdAt: "desc" }, include: { reviewer: { select: { name: true } } } },
    },
  });

  if (!intern) return null;

  const projects = intern.assignments.map(({ project }) => {
    const progress = computeProgress(project.milestones, project.tasks);
    return {
      id: project.id,
      title: project.title,
      status: project.status,
      progress: progress.percent,
      lead: project.lead.name,
      completed: project.status === "COMPLETED",
    };
  });

  let hours = 0;
  let daysPresent = 0;
  let daysAbsent = 0;
  let daysLeave = 0;
  let missedCheckouts = 0;

  for (const record of intern.attendance) {
    if (record.status === "PRESENT") {
      daysPresent += 1;
      if (record.checkIn && record.checkOut) hours += hoursBetween(record.checkIn, record.checkOut);
    } else if (record.status === "ABSENT") {
      daysAbsent += 1;
    } else if (record.status === "LEAVE") {
      daysLeave += 1;
    }
    if (record.missedCheckout) missedCheckouts += 1;
  }

  const finalReview = intern.reviews.find((review) => review.isFinal) ?? null;

  return {
    intern,
    projects,
    attendance: {
      daysPresent,
      daysAbsent,
      daysLeave,
      hoursWorked: Math.round(hours * 10) / 10,
      missedCheckouts,
    },
    performance: finalReview
      ? {
          periodLabel: finalReview.periodLabel,
          average: reviewAverage(finalReview),
          quality: finalReview.quality,
          timeliness: finalReview.timeliness,
          communication: finalReview.communication,
          initiative: finalReview.initiative,
          attendance: finalReview.attendance,
          comment: finalReview.comment,
          reviewer: finalReview.reviewer.name,
        }
      : null,
  };
}
