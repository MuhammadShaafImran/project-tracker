import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canScoreIntern, scopedInternIds } from "@/lib/rbac";
import { Badge, Empty, PageHeader, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { RadarChart } from "@/components/charts";
import { createReviewAction } from "@/app/actions/reviews";
import {
  REVIEW_PERIODS,
  REVIEW_PERIOD_LABEL,
  SCORE_CRITERIA,
  type ReviewPeriod,
} from "@/lib/constants";
import { formatDate, reviewAverage } from "@/lib/format";

export const metadata: Metadata = { title: "Performance" };

/** Radar axes need one short word per criterion. */
const SHORT_CRITERION: Record<string, string> = {
  quality: "Quality",
  timeliness: "Timeliness",
  communication: "Communication",
  initiative: "Initiative",
  attendance: "Attendance",
};

export default async function PerformancePage() {
  const user = await requireUser();
  const isIntern = user.role === "INTERN";
  const scope = await scopedInternIds(user);

  if (isIntern) {
    const reviews = user.internProfile
      ? await db.performanceReview.findMany({
          where: { internId: user.internProfile.id, isFinal: true },
          include: { reviewer: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        })
      : [];

    return (
      <div className="stack">
        <PageHeader
          eyebrow="People ops"
          title="My performance"
          description="Your final scores appear here. Monthly working scores stay with your lead and HR until the internship completes."
        />
        {reviews.length === 0 ? (
          <Empty
            title="No final score yet"
            body="Your project lead submits the completion review at the end of the internship."
          />
        ) : (
          reviews.map((review) => (
            <div key={review.id} className="card" style={{ maxWidth: 720 }}>
              <div className="row-between">
                <div>
                  <p className="eyebrow">Final score</p>
                  <p className="metric" style={{ margin: "8px 0 0" }}>
                    {reviewAverage(review).toFixed(1)} <span className="text-sm text-muted">/ 5</span>
                  </p>
                  <p className="list-meta">
                    {review.periodLabel} · {review.reviewer.name} · {formatDate(review.createdAt)}
                  </p>
                </div>
                <Badge tone="success">Final</Badge>
              </div>

              <div
                style={{
                  display: "grid",
                  gap: 24,
                  marginTop: 24,
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  alignItems: "center",
                }}
              >
                <div className="stack-sm">
                  {SCORE_CRITERIA.map((criterion) => (
                    <div key={criterion.key}>
                      <div className="row-between" style={{ marginBottom: 6 }}>
                        <span className="text-sm">{criterion.label}</span>
                        <span className="text-sm num">{review[criterion.key]}/5</span>
                      </div>
                      <ProgressRow
                        value={(review[criterion.key] / 5) * 100}
                        tone={review[criterion.key] >= 4 ? "success" : undefined}
                      />
                    </div>
                  ))}
                </div>
                <RadarChart
                  axes={SCORE_CRITERIA.map((criterion) => ({
                    label: SHORT_CRITERION[criterion.key],
                    value: review[criterion.key],
                  }))}
                  size={220}
                  ariaLabel={`Score profile: ${SCORE_CRITERIA.map((criterion) => `${criterion.label} ${review[criterion.key]} of 5`).join(", ")}`}
                />
              </div>

              {review.comment ? (
                <div className="quote-card" style={{ marginTop: 24 }}>
                  <p className="serif-quote" style={{ margin: 0, color: "var(--ink-70)" }}>
                    “{review.comment}”
                  </p>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    );
  }

  const where: Prisma.PerformanceReviewWhereInput =
    scope === "all" ? {} : { internId: { in: scope } };

  const [reviews, interns] = await Promise.all([
    db.performanceReview.findMany({
      where,
      include: {
        intern: { include: { user: { select: { name: true } } } },
        reviewer: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.internProfile.findMany({
      where: { status: { in: ["ACTIVE", "COMPLETED"] }, ...(scope === "all" ? {} : { id: { in: scope } }) },
      include: { user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const scorable: typeof interns = [];
  for (const intern of interns) {
    if (await canScoreIntern(user, intern.id)) scorable.push(intern);
  }

  const averages = reviews.map((review) => reviewAverage(review));
  const teamAverage = averages.length > 0 ? averages.reduce((sum, value) => sum + value, 0) / averages.length : 0;
  const finals = reviews.filter((review) => review.isFinal);
  const criteriaAverages = SCORE_CRITERIA.map((criterion) => ({
    label: SHORT_CRITERION[criterion.key],
    value:
      reviews.length > 0
        ? Math.round((reviews.reduce((sum, review) => sum + review[criterion.key], 0) / reviews.length) * 10) / 10
        : 0,
  }));

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title="Performance"
        description="Score task quality, timeliness, communication, initiative and attendance from 1 to 5. Interns only see the final review."
      />

      <div className="grid-stats">
        <Stat label="Reviews" value={reviews.length} note={`${finals.length} final`} />
        <Stat label="Average score" value={teamAverage > 0 ? teamAverage.toFixed(1) : "—"} note="All reviews in scope" />
        <Stat label="Interns scorable" value={scorable.length} />
      </div>

      {reviews.length > 0 ? (
        <section className="card">
          <SectionHead
            title="Score profile"
            description="Average of every criterion across the reviews in your scope."
          />
          <div
            style={{
              display: "grid",
              gap: 24,
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              alignItems: "center",
            }}
          >
            <RadarChart
              axes={criteriaAverages}
              size={240}
              tone="peach"
              ariaLabel={`Average criteria: ${criteriaAverages.map((item) => `${item.label} ${item.value}`).join(", ")}`}
            />
            <div className="stack-sm">
              {criteriaAverages.map((item) => (
                <div key={item.label}>
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <span className="text-sm">{item.label}</span>
                    <span className="text-sm num">{item.value.toFixed(1)}/5</span>
                  </div>
                  <ProgressRow value={(item.value / 5) * 100} tone={item.value >= 4 ? "success" : undefined} />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {user.role !== "CEO" && scorable.length > 0 ? (
        <section className="card">
          <SectionHead
            title="Score an intern"
            description="Monthly reviews stay private; mark a review as final at project or internship completion."
          />
          <form action={createReviewAction} className="form-grid">
            <div className="field">
              <label htmlFor="internId">Intern</label>
              <select id="internId" name="internId" className="select" required defaultValue="">
                <option value="" disabled>
                  Choose an intern
                </option>
                {scorable.map((intern) => (
                  <option key={intern.id} value={intern.id}>
                    {intern.user.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="period">Review type</label>
              <select id="period" name="period" className="select" defaultValue="MONTHLY">
                {REVIEW_PERIODS.map((period) => (
                  <option key={period} value={period}>
                    {REVIEW_PERIOD_LABEL[period]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="periodLabel">Period label</label>
              <input
                id="periodLabel"
                name="periodLabel"
                className="input"
                placeholder="e.g. November 2026"
                required
              />
            </div>

            {SCORE_CRITERIA.map((criterion) => (
              <div className="field" key={criterion.key}>
                <label htmlFor={criterion.key}>{criterion.label}</label>
                <select id={criterion.key} name={criterion.key} className="select" defaultValue="3">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <option key={score} value={score}>
                      {score} — {["Poor", "Below expectations", "Meets", "Strong", "Exceptional"][score - 1]}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <div className="field field-full">
              <label htmlFor="comment">Comment</label>
              <textarea
                id="comment"
                name="comment"
                className="textarea"
                placeholder="What went well, and what should change next month?"
              />
            </div>
            <label className="checkbox-row field-full">
              <input type="checkbox" name="isFinal" />
              Mark as the final review (visible to the intern)
            </label>
            <div className="field field-full">
              <button type="submit" className="btn btn-primary" style={{ justifySelf: "start" }}>
                Save review
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section>
        <SectionHead title="Review history" description="Every review in your scope, newest first." />
        {reviews.length === 0 ? (
          <Empty title="No reviews yet" body="Submit the first review above." />
        ) : (
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th>Intern</th>
                    <th>Period</th>
                    <th>Type</th>
                    {SCORE_CRITERIA.map((criterion) => (
                      <th key={criterion.key} title={criterion.label}>
                        {criterion.label.split(" ")[0]}
                      </th>
                    ))}
                    <th>Average</th>
                    <th>Reviewer</th>
                    <th>Final</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((review) => (
                    <tr key={review.id}>
                      <td>
                        <Link href={`/interns/${review.internId}`} className="cell-strong">
                          {review.intern.user.name}
                        </Link>
                      </td>
                      <td>{review.periodLabel}</td>
                      <td>{REVIEW_PERIOD_LABEL[review.period as ReviewPeriod]}</td>
                      {SCORE_CRITERIA.map((criterion) => (
                        <td key={criterion.key} className="cell-num">
                          {review[criterion.key]}
                        </td>
                      ))}
                      <td className="cell-num" style={{ fontWeight: 600 }}>
                        {reviewAverage(review).toFixed(1)}
                      </td>
                      <td className="text-sm">{review.reviewer.name}</td>
                      <td>{review.isFinal ? <Badge tone="success">Final</Badge> : <span className="list-meta">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
