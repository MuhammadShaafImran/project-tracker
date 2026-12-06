import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { internRoster, projectBoard, summariseAttendance } from "@/lib/data";
import { computeProgress, projectSchedule } from "@/lib/progress";
import { Badge, Empty, PageHeader, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import {
  ATTENDANCE_STATUS_LABEL,
  INTERN_STATUS_LABEL,
  PROJECT_STATUS_LABEL,
  type InternStatus,
  type ProjectStatus,
} from "@/lib/constants";
import { addDays, formatDate, formatTenure, reviewAverage, startOfDay } from "@/lib/format";
import { scopedInternIds } from "@/lib/rbac";
import { listArchivedReports, storageConfigured } from "@/lib/storage";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const user = await requireUser();
  const [roster, projects] = await Promise.all([internRoster(user), projectBoard(user)]);
  const today = startOfDay(new Date());

  const byStatus = (["ACTIVE", "COMPLETED", "TERMINATED"] as const).map((status) => ({
    status,
    count: roster.filter((intern) => intern.status === status).length,
  }));

  const paid = roster.filter((intern) => intern.paid).length;
  const unpaid = roster.length - paid;
  const canSeePay = user.role !== "LEAD";

  const attendance = summariseAttendance(
    roster.flatMap((intern) => intern.attendance.filter((record) => record.date >= addDays(today, -30))),
  );

  const scopedProjects = projects.map((project) => {
    const progress = computeProgress(project.milestones, project.tasks);
    return { project, progress, schedule: projectSchedule(project) };
  });

  const completedInterns = roster.filter((intern) => intern.status !== "ACTIVE");

  const scope = await scopedInternIds(user);
  const archivedReports = (await listArchivedReports()).filter((report) =>
    scope === "all" ? true : scope.includes(report.internId),
  );
  const internNames = new Map(roster.map((intern) => [intern.id, intern.user.name]));

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        description="Programme health across interns, tenure, attendance and project delivery. Completion reports are generated per intern."
      />

      <div className="grid-stats">
        <Stat label="Interns on record" value={roster.length} note={`${byStatus[0].count} active`} />
        <Stat label="Completed" value={byStatus[1].count} note="Records retained" />
        <Stat label="Active projects" value={scopedProjects.filter((item) => item.project.status !== "COMPLETED").length} />
        <Stat
          label="Overdue projects"
          value={scopedProjects.filter((item) => item.schedule.late && item.project.status !== "COMPLETED").length}
        />
        {canSeePay ? <Stat label="Paid / unpaid" value={`${paid} / ${unpaid}`} /> : null}
      </div>

      <div className="grid-stats">
        <div className="card">
          <p className="eyebrow">Interns by status</p>
          <div className="stack-sm" style={{ marginTop: 14 }}>
            {byStatus.map(({ status, count }) => (
              <div key={status} className="row-between">
                <span className="text-sm">{INTERN_STATUS_LABEL[status]}</span>
                <div className="row" style={{ gap: 10, flex: 1, justifyContent: "flex-end" }}>
                  <div style={{ width: 120 }}>
                    <ProgressRow value={roster.length === 0 ? 0 : (count / roster.length) * 100} />
                  </div>
                  <span className="num text-sm" style={{ minWidth: 20, textAlign: "right" }}>
                    {count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <p className="eyebrow">Attendance · last 30 days</p>
          <div className="stack-sm" style={{ marginTop: 14 }}>
            <div className="row-between">
              <span className="text-sm">{ATTENDANCE_STATUS_LABEL.PRESENT} days</span>
              <span className="num text-sm">{attendance.present}</span>
            </div>
            <div className="row-between">
              <span className="text-sm">{ATTENDANCE_STATUS_LABEL.LEAVE} days</span>
              <span className="num text-sm">{attendance.leave}</span>
            </div>
            <div className="row-between">
              <span className="text-sm">{ATTENDANCE_STATUS_LABEL.ABSENT} days</span>
              <span className="num text-sm">{attendance.absent}</span>
            </div>
            <div className="row-between">
              <span className="text-sm">Hours logged</span>
              <span className="num text-sm">{attendance.hours.toFixed(1)}</span>
            </div>
            <div className="row-between">
              <span className="text-sm">Missed check-outs</span>
              <span className="num text-sm">{attendance.missedCheckouts}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <p className="eyebrow">Tenure</p>
          <div className="stack-sm" style={{ marginTop: 14 }}>
            {roster.slice(0, 5).map((intern) => (
              <div key={intern.id} className="row-between">
                <Link href={`/interns/${intern.id}`} className="text-sm" style={{ color: "rgba(0,0,0,0.8)" }}>
                  {intern.user.name}
                </Link>
                <span className="list-meta">
                  {formatTenure(intern.joiningDate, intern.completionDate ?? today)}
                </span>
              </div>
            ))}
            {roster.length === 0 ? <p className="text-sm text-body">No records.</p> : null}
          </div>
        </div>
      </div>

      <section>
        <SectionHead
          title="Project progress — expected vs. actual"
          description="Progress is derived from tasks. Actual completion is recorded when a project is marked Completed."
        />
        {scopedProjects.length === 0 ? (
          <Empty title="No projects in scope" />
        ) : (
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Lead</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Started</th>
                    <th>Expected</th>
                    <th>Actual</th>
                    <th>Schedule</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedProjects.map(({ project, progress, schedule }) => (
                    <tr key={project.id}>
                      <td>
                        <Link href={`/projects/${project.id}`} className="cell-strong">
                          {project.title}
                        </Link>
                      </td>
                      <td className="text-sm">{project.lead.name}</td>
                      <td>
                        <Badge tone={project.status === "COMPLETED" ? "success" : "info"}>
                          {PROJECT_STATUS_LABEL[project.status as ProjectStatus]}
                        </Badge>
                      </td>
                      <td style={{ minWidth: 140 }}>
                        <ProgressRow value={progress.percent} tone={schedule.tone === "danger" ? "danger" : undefined} />
                      </td>
                      <td className="cell-num">{formatDate(project.startDate)}</td>
                      <td className="cell-num">{formatDate(project.expectedEndDate)}</td>
                      <td className="cell-num">{project.actualEndDate ? formatDate(project.actualEndDate) : "—"}</td>
                      <td>
                        <Badge tone={schedule.tone}>{schedule.label}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section>
        <SectionHead
          title="Completion reports"
          description="PDF summary of tenure, projects, attendance and the final performance score."
        />
        {completedInterns.length === 0 ? (
          <Empty title="No completed or departed interns yet" body="Reports become available as internships close." />
        ) : (
          <div className="stack-sm">
            {completedInterns.map((intern) => {
              const finalReview = intern.reviews[0];
              return (
                <div key={intern.id} className="card" style={{ padding: 18 }}>
                  <div className="row-between">
                    <div>
                      <p className="card-title">{intern.user.name}</p>
                      <p className="list-meta">
                        {INTERN_STATUS_LABEL[intern.status as InternStatus]} ·{" "}
                        {formatTenure(intern.joiningDate, intern.completionDate ?? today)}
                        {finalReview ? ` · final score ${reviewAverage(finalReview).toFixed(1)}` : " · no final score"}
                      </p>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      <Link href={`/reports/intern/${intern.id}`} className="btn btn-outline btn-sm">
                        View report
                      </Link>
                      <a href={`/api/reports/intern/${intern.id}/pdf`} className="btn btn-primary btn-sm">
                        <Icon name="download" size={14} /> PDF
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="hint" style={{ marginTop: 12 }}>
          Any intern with a record can be exported from their profile page, including active internships.
        </p>
      </section>

      {storageConfigured() ? (
        <section>
          <SectionHead
            title="Report archive"
            description="Copies kept in object storage, so exports survive independently of the app."
          />
          {archivedReports.length === 0 ? (
            <Empty
              title="Nothing archived yet"
              body="Open a completion report as a PDF and the copy is stored automatically."
            />
          ) : (
            <div className="stack-sm">
              {archivedReports.slice(0, 12).map((report) => (
                <div key={report.key} className="card" style={{ padding: 18 }}>
                  <div className="row-between">
                    <div>
                      <p className="card-title">
                        {internNames.get(report.internId) ?? "Intern report"}
                      </p>
                      <p className="list-meta">
                        {formatDate(report.archivedAt)} · {Math.max(1, Math.round(report.size / 1024))} KB
                      </p>
                    </div>
                    <a
                      href={`/api/reports/archive/download?key=${encodeURIComponent(report.key)}`}
                      className="btn btn-outline btn-sm"
                    >
                      <Icon name="download" size={14} /> Download
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
