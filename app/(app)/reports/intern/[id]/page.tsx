import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { completionReportData } from "@/lib/reports";
import { canViewIntern } from "@/lib/rbac";
import { Badge, AccessDenied, ProgressRow } from "@/components/ui";
import { Icon } from "@/components/icons";
import { PrintButton } from "@/components/print-button";
import {
  ENGAGEMENT_LABEL,
  INTERN_STATUS_LABEL,
  SCORE_CRITERIA,
  type Engagement,
  type InternStatus,
} from "@/lib/constants";
import { formatDate, formatTenure, reviewAverage } from "@/lib/format";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const data = await completionReportData(id);
  return { title: data ? `${data.intern.user.name} · Completion report` : "Completion report" };
}

export default async function CompletionReportPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireUser();

  if (!(await canViewIntern(user, id))) {
    return <AccessDenied message="This completion report is outside your scope." />;
  }

  const data = await completionReportData(id);
  if (!data) notFound();

  const { intern, projects, attendance, performance } = data;
  const tenureEnd = intern.completionDate ?? new Date();
  const finalReview = intern.reviews.find((review) => review.isFinal) ?? null;

  return (
    <div className="stack">
      <div className="row-between no-print">
        <div>
          <p className="eyebrow">Report</p>
          <h1 className="page-title" style={{ marginTop: 6 }}>
            Completion report
          </h1>
        </div>
        <div className="row">
          <Link href={`/interns/${intern.id}`} className="btn btn-ghost">
            Back to profile
          </Link>
          <PrintButton />
          <a href={`/api/reports/intern/${intern.id}/pdf`} className="btn btn-primary">
            <Icon name="download" size={15} /> Download PDF
          </a>
        </div>
      </div>

      <div className="report-sheet">
        <div style={{ borderTop: "3px solid #0075DE", width: 48, marginBottom: 20 }} />
        <p className="text-sm text-body" style={{ margin: 0 }}>
          Intern &amp; Project Management
        </p>
        <h2 style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-1.2px", margin: "6px 0 0" }}>
          Internship Completion Report
        </h2>
        <p className="text-sm text-body" style={{ marginTop: 4 }}>
          {intern.user.name} · {intern.user.email}
        </p>

        <div className="report-grid" style={{ marginTop: 28, padding: "18px 20px", background: "#F6F5F4", borderRadius: 12 }}>
          <div>
            <p className="eyebrow">Tenure</p>
            <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{formatTenure(intern.joiningDate, tenureEnd)}</p>
          </div>
          <div>
            <p className="eyebrow">Joined</p>
            <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{formatDate(intern.joiningDate)}</p>
          </div>
          <div>
            <p className="eyebrow">Completed</p>
            <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{formatDate(intern.completionDate)}</p>
          </div>
          <div>
            <p className="eyebrow">Hours logged</p>
            <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{attendance.hoursWorked.toFixed(1)} h</p>
          </div>
        </div>

        <section style={{ marginTop: 32 }}>
          <p className="eyebrow">Profile</p>
          <div className="form-grid" style={{ marginTop: 12, gap: 16 }}>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>University</p>
              <p className="text-sm">{intern.university ?? "—"}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Degree</p>
              <p className="text-sm">{intern.degree ?? "—"}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Mentor</p>
              <p className="text-sm">{intern.mentor?.name ?? "—"}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Working hours</p>
              <p className="text-sm">
                {intern.hoursPerWeek} h/week · {ENGAGEMENT_LABEL[intern.engagement as Engagement]}
              </p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Status</p>
              <p className="text-sm">{INTERN_STATUS_LABEL[intern.status as InternStatus]}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Skills</p>
              <p className="text-sm">{intern.skills ?? "—"}</p>
            </div>
          </div>
        </section>

        <section style={{ marginTop: 28 }}>
          <p className="eyebrow">Projects</p>
          {projects.length === 0 ? (
            <p className="text-sm text-body" style={{ marginTop: 8 }}>
              No projects assigned.
            </p>
          ) : (
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Lead</th>
                    <th>Status</th>
                    <th>Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.id}>
                      <td className="cell-strong">{project.title}</td>
                      <td className="text-sm">{project.lead}</td>
                      <td className="text-sm">{project.completed ? "Completed" : project.status.replace(/_/g, " ")}</td>
                      <td style={{ minWidth: 120 }}>
                        <ProgressRow value={project.progress} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section style={{ marginTop: 28 }}>
          <p className="eyebrow">Attendance</p>
          <div className="report-grid" style={{ marginTop: 10 }}>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Days present</p>
              <p className="text-sm">{attendance.daysPresent}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Days absent</p>
              <p className="text-sm">{attendance.daysAbsent}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Leave days</p>
              <p className="text-sm">{attendance.daysLeave}</p>
            </div>
            <div>
              <p className="eyebrow" style={{ color: "var(--color-muted)" }}>Missed check-outs</p>
              <p className="text-sm">{attendance.missedCheckouts}</p>
            </div>
          </div>
        </section>

        <section style={{ marginTop: 28 }}>
          <p className="eyebrow">Performance</p>
          {performance ? (
            <div style={{ marginTop: 10 }}>
              <div className="row" style={{ alignItems: "baseline", gap: 6 }}>
                <span className="metric" style={{ fontSize: 36 }}>
                  {performance.average.toFixed(1)}
                </span>
                <span className="text-sm text-muted">/ 5 final</span>
                <span className="list-meta">· {performance.periodLabel}</span>
              </div>
              <div className="form-grid" style={{ marginTop: 16, gap: 12 }}>
                {SCORE_CRITERIA.map((criterion) => (
                  <div key={criterion.key}>
                    <div className="row-between" style={{ marginBottom: 4 }}>
                      <span className="text-sm">{criterion.label}</span>
                      <span className="text-sm num">{performance[criterion.key]}/5</span>
                    </div>
                    <ProgressRow value={(performance[criterion.key] / 5) * 100} />
                  </div>
                ))}
              </div>
              {performance.comment ? (
                <div className="quote-card" style={{ marginTop: 20 }}>
                  <p className="serif-quote" style={{ margin: 0, color: "rgba(0,0,0,0.8)" }}>
                    “{performance.comment}”
                  </p>
                  <p className="list-meta" style={{ marginTop: 10 }}>
                    {performance.reviewer}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-body" style={{ marginTop: 8 }}>
              No final performance score recorded.
              {finalReview ? "" : " HR or the project lead can add one from the Performance page."}
            </p>
          )}
        </section>

        <p className="list-meta" style={{ marginTop: 36, paddingTop: 16, borderTop: "1px solid rgba(0,0,0,0.1)" }}>
          Generated {formatDate(new Date())} · Intern &amp; Project Management Platform · Confidential
        </p>
      </div>
    </div>
  );
}
