import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canViewIntern, canViewPaidStatus, canWriteInternRecords, seesEverything } from "@/lib/rbac";
import { summariseAttendance } from "@/lib/data";
import { computeProgress } from "@/lib/progress";
import { Avatar, Badge, Empty, KeyValue, PageHeader, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { deleteInternAction, setInternStatusAction } from "@/app/actions/interns";
import {
  ATTENDANCE_STATUS_LABEL,
  ENGAGEMENT_LABEL,
  INTERN_STATUS_LABEL,
  PROJECT_STATUS_LABEL,
  REVIEW_PERIOD_LABEL,
  type AttendanceStatus,
  type Engagement,
  type InternStatus,
  type ProjectStatus,
  type ReviewPeriod,
} from "@/lib/constants";
import {
  formatDate,
  formatHours,
  formatTenure,
  formatTime,
  hoursBetween,
  reviewAverage,
  startOfDay,
  addDays,
} from "@/lib/format";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const intern = await db.internProfile.findUnique({
    where: { id },
    select: { user: { select: { name: true } } },
  });
  return { title: intern?.user.name ?? "Intern" };
}

export default async function InternDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireUser();

  if (!(await canViewIntern(user, id))) {
    return (
      <div className="card" style={{ maxWidth: 520 }}>
        <p className="eyebrow">Restricted</p>
        <h1 className="section-title" style={{ marginTop: 8 }}>
          This record is outside your scope
        </h1>
        <p className="text-sm text-body" style={{ marginTop: 8 }}>
          Project leads only see interns on their own projects or their mentees.
        </p>
      </div>
    );
  }

  const intern = await db.internProfile.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      mentor: { select: { id: true, name: true } },
      assignments: {
        include: {
          project: {
            include: {
              lead: { select: { name: true } },
              milestones: { include: { tasks: true }, orderBy: { position: "asc" } },
              tasks: true,
            },
          },
        },
      },
      attendance: { orderBy: { date: "desc" }, take: 45 },
      leaveRequests: {
        orderBy: { startDate: "desc" },
        take: 8,
        include: { reviewer: { select: { name: true } } },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: { reviewer: { select: { name: true } } },
      },
    },
  });

  if (!intern) notFound();

  const isSelf = user.internProfile?.id === intern.id;
  const showPaid = canViewPaidStatus(user, intern.userId);
  const canSeeAllReviews = seesEverything(user) || (user.role === "LEAD" && !isSelf);
  const visibleReviews = isSelf ? intern.reviews.filter((review) => review.isFinal) : intern.reviews;
  const finalReview = intern.reviews.find((review) => review.isFinal) ?? null;

  const today = startOfDay(new Date());
  const last30 = intern.attendance.filter((record) => record.date >= addDays(today, -30));
  const totals = summariseAttendance(last30);

  return (
    <div className="stack">
      <PageHeader
        eyebrow={intern.status === "ACTIVE" ? "Active intern" : INTERN_STATUS_LABEL[intern.status as InternStatus]}
        title={
          <span className="row" style={{ gap: 14 }}>
            <Avatar name={intern.user.name} size="lg" />
            {intern.user.name}
          </span>
        }
        description={
          <>
            {intern.degree ? `${intern.degree} · ` : ""}
            {intern.university ?? "University not recorded"}
          </>
        }
        actions={
          <>
            <Link href={`/reports/intern/${intern.id}`} className="btn btn-outline">
              <Icon name="report" size={15} /> Completion report
            </Link>
            {canWriteInternRecords(user) ? (
              <Link href={`/interns/${intern.id}/edit`} className="btn btn-primary">
                <Icon name="edit" size={15} /> Edit record
              </Link>
            ) : null}
          </>
        }
      />

      <div className="detail-grid">
        <div className="stack">
          <section className="card">
            <SectionHead title="Contact and background" />
            <div className="form-grid" style={{ gap: 20 }}>
              <KeyValue label="Email">{intern.user.email}</KeyValue>
              <KeyValue label="Phone">{intern.phone ?? "—"}</KeyValue>
              <KeyValue label="University">{intern.university ?? "—"}</KeyValue>
              <KeyValue label="Degree">{intern.degree ?? "—"}</KeyValue>
              <KeyValue label="Mentor">{intern.mentor?.name ?? "Not assigned"}</KeyValue>
              <KeyValue label="Emergency contact">{intern.emergencyContact ?? "—"}</KeyValue>
              <div style={{ gridColumn: "1 / -1" }}>
                <KeyValue label="Skills">
                  {intern.skills ? (
                    <span className="row" style={{ gap: 6 }}>
                      {intern.skills.split(",").map((skill) => (
                        <span key={skill} className="chip">
                          {skill.trim()}
                        </span>
                      ))}
                    </span>
                  ) : (
                    "—"
                  )}
                </KeyValue>
              </div>
              {intern.notes ? (
                <div style={{ gridColumn: "1 / -1" }}>
                  <KeyValue label="Notes">{intern.notes}</KeyValue>
                </div>
              ) : null}
            </div>
          </section>

          <section>
            <SectionHead
              title="Projects"
              description="One intern can work across several projects; progress is derived from tasks."
            />
            {intern.assignments.length === 0 ? (
              <Empty title="Not assigned to a project" body="A project lead or HR can assign this intern from the project page." />
            ) : (
              <div className="stack-sm">
                {intern.assignments.map(({ project }) => {
                  const progress = computeProgress(project.milestones, project.tasks);
                  return (
                    <Link key={project.id} href={`/projects/${project.id}`} className="card-link">
                      <div className="row-between">
                        <div>
                          <p className="card-title">{project.title}</p>
                          <p className="list-meta">
                            {PROJECT_STATUS_LABEL[project.status as ProjectStatus]} · lead {project.lead.name} · due{" "}
                            {formatDate(project.expectedEndDate)}
                          </p>
                        </div>
                        <Badge tone={project.status === "COMPLETED" ? "success" : "info"}>
                          {progress.doneTasks}/{progress.totalTasks} tasks
                        </Badge>
                      </div>
                      <div style={{ marginTop: 14 }}>
                        <ProgressRow value={progress.percent} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <SectionHead
              title="Attendance"
              description="Last 30 days, calculated from check-in and check-out."
              action={
                <Link href="/attendance" className="btn btn-ghost btn-sm">
                  Full attendance <Icon name="arrowRight" size={13} />
                </Link>
              }
            />
            <div className="grid-stats" style={{ marginBottom: 16 }}>
              <Stat label="Days present" value={totals.present} />
              <Stat label="Hours worked" value={totals.hours.toFixed(1)} />
              <Stat label="Leave / absent" value={`${totals.leave} / ${totals.absent}`} />
              <Stat label="Missed check-outs" value={totals.missedCheckouts} />
            </div>
            <div className="table-wrap">
              <div className="table-scroll">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Check in</th>
                      <th>Check out</th>
                      <th>Hours</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {intern.attendance.slice(0, 10).map((record) => (
                      <tr key={record.id}>
                        <td className="cell-num">{formatDate(record.date)}</td>
                        <td>
                          <Badge
                            tone={
                              record.status === "PRESENT" ? "success" : record.status === "LEAVE" ? "warning" : "danger"
                            }
                          >
                            {ATTENDANCE_STATUS_LABEL[record.status as AttendanceStatus]}
                          </Badge>
                        </td>
                        <td className="cell-num">{formatTime(record.checkIn)}</td>
                        <td className="cell-num">{formatTime(record.checkOut)}</td>
                        <td className="cell-num">
                          {record.checkIn && record.checkOut
                            ? `${hoursBetween(record.checkIn, record.checkOut).toFixed(1)} h`
                            : "—"}
                        </td>
                        <td className="text-sm" style={{ color: "var(--color-body)" }}>
                          {record.missedCheckout ? "Missed check-out" : record.note ?? "—"}
                        </td>
                      </tr>
                    ))}
                    {intern.attendance.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-sm text-body">
                          No attendance recorded yet.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section>
            <SectionHead title="Leave history" />
            <div className="card" style={{ padding: "8px 20px" }}>
              {intern.leaveRequests.length === 0 ? (
                <p className="text-sm text-body" style={{ padding: "12px 0" }}>
                  No leave requests.
                </p>
              ) : (
                <div className="list">
                  {intern.leaveRequests.map((leave) => (
                    <div key={leave.id} className="list-row">
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span className="list-title" style={{ display: "block" }}>
                          {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
                        </span>
                        <span className="list-meta">
                          {leave.days} day{leave.days === 1 ? "" : "s"} · {leave.reason}
                          {leave.reviewer ? ` · reviewed by ${leave.reviewer.name}` : ""}
                        </span>
                      </span>
                      <Badge
                        tone={
                          leave.status === "APPROVED" ? "success" : leave.status === "REJECTED" ? "danger" : "warning"
                        }
                      >
                        {leave.status.toLowerCase()}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <p className="eyebrow">Contract</p>
            <div className="stack-sm" style={{ marginTop: 14, gap: 14 }}>
              <KeyValue label="Joined">{formatDate(intern.joiningDate)}</KeyValue>
              <KeyValue label="Completion">
                {intern.completionDate ? formatDate(intern.completionDate) : "Not set"}
              </KeyValue>
              <KeyValue label="Tenure">
                {formatTenure(intern.joiningDate, intern.completionDate ?? new Date())}
              </KeyValue>
              <KeyValue label="Working hours">
                {intern.hoursPerWeek} h/week · {ENGAGEMENT_LABEL[intern.engagement as Engagement]}
              </KeyValue>
              {showPaid ? (
                <KeyValue label="Compensation">
                  <Badge tone={intern.paid ? "info" : "neutral"}>{intern.paid ? "Paid" : "Unpaid"}</Badge>
                </KeyValue>
              ) : (
                <p className="hint">Paid status is hidden for project leads.</p>
              )}
              <KeyValue label="Status">
                <Badge
                  tone={intern.status === "ACTIVE" ? "success" : intern.status === "COMPLETED" ? "info" : "neutral"}
                >
                  {INTERN_STATUS_LABEL[intern.status as InternStatus]}
                </Badge>
              </KeyValue>
            </div>

            {canWriteInternRecords(user) ? (
              <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                <form action={setInternStatusAction} className="row" style={{ gap: 8 }}>
                  <input type="hidden" name="internId" value={intern.id} />
                  <select
                    className="select"
                    name="status"
                    defaultValue={intern.status}
                    aria-label="Change intern status"
                    style={{ width: 160 }}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="TERMINATED">Terminated / Left</option>
                  </select>
                  <button type="submit" className="btn btn-outline btn-sm">
                    Update
                  </button>
                </form>
                <details style={{ marginTop: 14 }}>
                  <summary className="text-xs" style={{ cursor: "pointer", color: "var(--color-muted)" }}>
                    Delete record permanently
                  </summary>
                  <form action={deleteInternAction} style={{ marginTop: 8 }}>
                    <input type="hidden" name="internId" value={intern.id} />
                    <p className="hint" style={{ marginBottom: 8 }}>
                      Deletes the account, assignments, attendance and reviews. Completed records are normally kept.
                    </p>
                    <button type="submit" className="btn btn-danger btn-sm">
                      Delete {intern.user.name}
                    </button>
                  </form>
                </details>
              </div>
            ) : null}
          </section>

          <section className="card">
            <div className="row-between">
              <p className="eyebrow">Performance</p>
              <Link href="/performance" className="text-xs link">
                All scores
              </Link>
            </div>

            {finalReview ? (
              <div style={{ marginTop: 14 }}>
                <div className="row" style={{ alignItems: "baseline", gap: 6 }}>
                  <span className="metric" style={{ fontSize: 40 }}>
                    {reviewAverage(finalReview).toFixed(1)}
                  </span>
                  <span className="text-sm text-muted">/ 5 final</span>
                </div>
                <p className="text-sm text-body" style={{ marginTop: 4 }}>
                  {finalReview.periodLabel} · {finalReview.reviewer.name}
                </p>
                {finalReview.comment ? (
                  <p className="serif-quote" style={{ marginTop: 12, color: "var(--color-body)" }}>
                    “{finalReview.comment}”
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-body" style={{ marginTop: 12 }}>
                {isSelf
                  ? "Your final score appears here once your lead completes the completion review."
                  : "No final review yet."}
              </p>
            )}

            {canSeeAllReviews && visibleReviews.length > 0 ? (
              <div style={{ marginTop: 16 }}>
                <p className="eyebrow" style={{ marginBottom: 10 }}>
                  Review history
                </p>
                <div className="list">
                  {visibleReviews.map((review) => (
                    <div key={review.id} className="list-row" style={{ alignItems: "flex-start" }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span className="list-title" style={{ display: "block" }}>
                          {review.periodLabel}
                        </span>
                        <span className="list-meta">
                          {REVIEW_PERIOD_LABEL[review.period as ReviewPeriod]} · {review.reviewer.name}
                          {review.isFinal ? " · final" : ""}
                        </span>
                      </span>
                      <span className="num text-sm" style={{ fontWeight: 600 }}>
                        {reviewAverage(review).toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
