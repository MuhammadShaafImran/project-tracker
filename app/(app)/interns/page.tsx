import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { internRoster, summariseAttendance } from "@/lib/data";
import { canViewPaidStatus, canWriteInternRecords } from "@/lib/rbac";
import { computeProgress } from "@/lib/progress";
import { Badge, Empty, PageHeader, ProgressRow } from "@/components/ui";
import { Icon } from "@/components/icons";
import { db } from "@/lib/db";
import {
  ENGAGEMENT_LABEL,
  INTERN_STATUSES,
  INTERN_STATUS_LABEL,
  type Engagement,
  type InternStatus,
} from "@/lib/constants";
import { formatDate, formatHours, formatTenure, reviewAverage } from "@/lib/format";

export const metadata: Metadata = { title: "Interns" };

type SearchParams = Promise<{ status?: string; paid?: string; q?: string }>;

export default async function InternsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;

  const roster = await internRoster(user, {
    status: params.status && INTERN_STATUSES.includes(params.status as InternStatus) ? params.status : undefined,
    paid: params.paid,
    search: params.q,
  });

  const projectProgress = await db.project.findMany({
    where: { assignments: { some: { internId: { in: roster.map((intern) => intern.id) } } } },
    select: { id: true, milestones: { include: { tasks: true } }, tasks: true },
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title="Intern records"
        description="Every intern on file, with tenure, working hours, assignment and current performance. Records are kept permanently."
        actions={
          canWriteInternRecords(user) ? (
            <Link href="/interns/new" className="btn btn-primary">
              <Icon name="plus" size={15} /> Add intern
            </Link>
          ) : null
        }
      />

      <form className="filter-bar" action="/interns">
        <input
          className="input"
          type="search"
          name="q"
          placeholder="Search name, university or skill"
          defaultValue={params.q ?? ""}
          aria-label="Search interns"
        />
        <select className="select" name="status" defaultValue={params.status ?? ""} aria-label="Filter by status">
          <option value="">All statuses</option>
          {INTERN_STATUSES.map((status) => (
            <option key={status} value={status}>
              {INTERN_STATUS_LABEL[status]}
            </option>
          ))}
        </select>
        <select className="select" name="paid" defaultValue={params.paid ?? ""} aria-label="Filter by pay">
          <option value="">Paid and unpaid</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
        </select>
        <button type="submit" className="btn btn-outline btn-sm">
          Apply
        </button>
        {params.q || params.status || params.paid ? (
          <Link href="/interns" className="btn btn-ghost btn-sm">
            Clear
          </Link>
        ) : null}
        <span className="list-meta" style={{ marginLeft: "auto" }}>
          {roster.length} record{roster.length === 1 ? "" : "s"}
        </span>
      </form>

      {roster.length === 0 ? (
        <Empty
          title="No interns match this view"
          body="Adjust the filters, or ask HR to add the intern to the workspace."
        />
      ) : (
        <div className="table-wrap">
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>Intern</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Tenure</th>
                  <th>Working hours</th>
                  {user.role !== "LEAD" ? <th>Paid</th> : null}
                  <th>Mentor</th>
                  <th>Projects</th>
                  <th>This week</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((intern) => {
                  const attendance = summariseAttendance(intern.attendance);
                  const progressValues = intern.assignments.map((assignment) => {
                    const project = projectProgress.find((item) => item.id === assignment.project.id);
                    return project ? computeProgress(project.milestones, project.tasks).percent : 0;
                  });
                  const average =
                    progressValues.length > 0
                      ? progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length
                      : 0;

                  return (
                    <tr key={intern.id}>
                      <td>
                        <Link href={`/interns/${intern.id}`} className="cell-strong">
                          {intern.user.name}
                        </Link>
                        <div className="list-meta">{intern.user.email}</div>
                      </td>
                      <td>
                        <Badge
                          tone={
                            intern.status === "ACTIVE"
                              ? "success"
                              : intern.status === "COMPLETED"
                                ? "info"
                                : "neutral"
                          }
                        >
                          {INTERN_STATUS_LABEL[intern.status as InternStatus]}
                        </Badge>
                      </td>
                      <td className="cell-num">{formatDate(intern.joiningDate)}</td>
                      <td className="cell-num">
                        {formatTenure(intern.joiningDate, intern.completionDate ?? new Date())}
                      </td>
                      <td>
                        {intern.hoursPerWeek} h · {ENGAGEMENT_LABEL[intern.engagement as Engagement]}
                      </td>
                      {user.role !== "LEAD" ? (
                        <td>
                          <Badge tone={intern.paid ? "info" : "neutral"}>{intern.paid ? "Paid" : "Unpaid"}</Badge>
                        </td>
                      ) : null}
                      <td>{intern.mentor?.name ?? "—"}</td>
                      <td>
                        {intern.assignments.length === 0 ? (
                          <span className="list-meta">—</span>
                        ) : (
                          <>
                            <span className="cell-strong">
                              {intern.assignments.length}
                              <span className="list-meta" style={{ marginLeft: 5 }}>
                                project{intern.assignments.length === 1 ? "" : "s"}
                              </span>
                            </span>
                            <div style={{ maxWidth: 130, marginTop: 6 }}>
                              <ProgressRow value={average} />
                            </div>
                          </>
                        )}
                      </td>
                      <td className="cell-num">
                        {attendance.present === 0 ? (
                          <span className="list-meta">—</span>
                        ) : (
                          <>
                            {formatHours(attendance.hours * 60)}
                            <div className="list-meta">{attendance.present} days</div>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="hint">
        Paid status is hidden from project leads. Final scores are only shown to the intern themselves, their lead and HR.
      </p>
    </div>
  );
}
