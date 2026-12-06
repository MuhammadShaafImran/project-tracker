import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { internRoster, projectBoard, startOfWeek, summariseAttendance } from "@/lib/data";
import { computeProgress } from "@/lib/progress";
import { Badge, Empty, PageHeader, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { formatDate, formatHours, initials } from "@/lib/format";
import { INTERN_STATUS_LABEL, ROLE_LABEL, type InternStatus } from "@/lib/constants";

export const metadata: Metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const user = await requireUser();
  if (user.role === "INTERN") redirect("/dashboard");

  const [roster, projects] = await Promise.all([internRoster(user), projectBoard(user)]);
  const ids = roster.map((intern) => intern.id);

  const openTasks =
    ids.length > 0
      ? await db.task.findMany({
          where: { assigneeId: { in: ids }, status: { not: "DONE" } },
          select: { assigneeId: true, status: true },
        })
      : [];

  const progressByProject = new Map(
    projects.map((project) => [project.id, computeProgress(project.milestones, project.tasks).percent]),
  );

  const rows = roster.map((intern) => {
    const values = intern.assignments
      .map((assignment) => progressByProject.get(assignment.project.id))
      .filter((value): value is number => typeof value === "number");
    const progress =
      values.length > 0 ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
    const tasks = openTasks.filter((task) => task.assigneeId === intern.id);
    return {
      intern,
      progress,
      open: tasks.length,
      blocked: tasks.filter((task) => task.status === "BLOCKED").length,
      attendance: summariseAttendance(intern.attendance),
    };
  });

  const active = rows.filter((row) => row.intern.status === "ACTIVE").length;
  const average =
    rows.length > 0 ? Math.round(rows.reduce((sum, row) => sum + row.progress, 0) / rows.length) : 0;
  const hours = rows.reduce((sum, row) => sum + row.attendance.hours, 0);

  const leadMap = new Map<string, { name: string; projects: number; people: Set<string> }>();
  for (const project of projects) {
    const entry = leadMap.get(project.lead.id) ?? {
      name: project.lead.name,
      projects: 0,
      people: new Set<string>(),
    };
    entry.projects += 1;
    for (const assignment of project.assignments) entry.people.add(assignment.internId);
    leadMap.set(project.lead.id, entry);
  }
  const leads = [...leadMap.values()].sort((a, b) => b.projects - a.projects);

  return (
    <div className="stack">
      <PageHeader
        eyebrow={user.role === "LEAD" ? "My team" : "Organisation"}
        title={user.role === "LEAD" ? "Your team board" : "Team"}
        description={
          user.role === "LEAD"
            ? "Everyone on your projects: current load, delivery progress and this week's attendance."
            : "Every intern and project lead in the programme, with load, progress and availability."
        }
        actions={
          <Link href="/dashboard" className="btn btn-outline btn-sm">
            Back to dashboard
          </Link>
        }
      />

      <div className="dash-kpis" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Stat index={0} icon="users" tone="violet" label="People" value={roster.length} note={`${active} active`} />
        <Stat index={1} icon="check" tone="peach" label="Open tasks" value={openTasks.length} note={`${openTasks.filter((task) => task.status === "BLOCKED").length} blocked`} href="/tasks" />
        <Stat index={2} icon="layers" tone="mint" label="Average progress" value={`${average}%`} note={`Across ${projects.length} projects`} href="/projects" />
        <Stat index={3} icon="clock" tone="amber" label="Hours this week" value={formatHours(hours * 60)} note={`Since ${formatDate(startOfWeek())}`} href="/attendance" />
      </div>

      {leads.length > 0 ? (
        <section className="card">
          <SectionHead
            title="Project leads"
            description="Who owns delivery, and how many people they work with."
          />
          <div className="team-leads">
            {leads.map((lead) => (
              <span key={lead.name} className="team-lead">
                <span className="avatar">{initials(lead.name)}</span>
                <span>
                  <span className="list-title" style={{ display: "block" }}>
                    {lead.name}
                  </span>
                  <span className="list-meta">
                    {ROLE_LABEL.LEAD} · {lead.projects} project{lead.projects === 1 ? "" : "s"} ·{" "}
                    {lead.people.size} intern{lead.people.size === 1 ? "" : "s"}
                  </span>
                </span>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <SectionHead
          title={user.role === "LEAD" ? "Team members" : "Everyone on record"}
          description="Open a record for the full profile, projects and review history."
        />
        {rows.length === 0 ? (
          <Empty title="No team members yet" body="Assign an intern to a project to build the team board." />
        ) : (
          <div className="grid-cards">
            {rows.map(({ intern, progress, open, blocked, attendance }, index) => (
              <Link
                key={intern.id}
                href={`/interns/${intern.id}`}
                className="card-link team-card reveal"
                style={{ ["--i" as string]: index } as React.CSSProperties}
              >
                <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                  <span className="avatar" style={{ width: 38, height: 38, flexBasis: 38 }}>
                    {initials(intern.user.name)}
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span className="card-title" style={{ display: "block" }}>
                      {intern.user.name}
                    </span>
                    <span className="list-meta">{intern.university ?? "No university recorded"}</span>
                  </span>
                  <Badge tone={intern.status === "ACTIVE" ? "success" : intern.status === "COMPLETED" ? "info" : "neutral"}>
                    {INTERN_STATUS_LABEL[intern.status as InternStatus]}
                  </Badge>
                </div>

                <div className="team-facts">
                  <span>
                    <strong>{intern.assignments.length}</strong> project{intern.assignments.length === 1 ? "" : "s"}
                  </span>
                  <span>
                    <strong>{open}</strong> open tasks{blocked > 0 ? ` · ${blocked} blocked` : ""}
                  </span>
                  <span>
                    <strong>{attendance.present}</strong> days present
                  </span>
                  <span>
                    <strong>{formatHours(attendance.hours * 60)}</strong> logged
                  </span>
                </div>

                <div style={{ marginTop: 16 }}>
                  <ProgressRow value={progress} tone={progress >= 70 ? "success" : progress < 30 ? "danger" : undefined} />
                </div>
                <p className="list-meta" style={{ marginTop: 8 }}>
                  Mentor {intern.mentor?.name ?? "—"} · joined {formatDate(intern.joiningDate)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <SectionHead title="Quick actions" description="Jump into the records behind this team." />
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <Link href="/attendance" className="btn btn-outline btn-sm">
            <Icon name="clock" size={14} /> Attendance
          </Link>
          <Link href="/leave" className="btn btn-outline btn-sm">
            <Icon name="calendar" size={14} /> Leave
          </Link>
          <Link href="/performance" className="btn btn-outline btn-sm">
            <Icon name="star" size={14} /> Performance
          </Link>
          <Link href="/reports" className="btn btn-ghost btn-sm">
            Reports <Icon name="arrowRight" size={13} />
          </Link>
        </div>
      </section>
    </div>
  );
}
