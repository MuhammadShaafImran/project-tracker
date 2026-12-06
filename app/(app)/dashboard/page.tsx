import Link from "next/link";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { scopedInternIds } from "@/lib/rbac";
import { internRoster, projectBoard, startOfWeek, summariseAttendance } from "@/lib/data";
import { computeProgress, nextSteps, projectSchedule } from "@/lib/progress";
import { Badge, Empty, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { AreaChart, BarChart, ChartLegend, DonutChart } from "@/components/charts";
import { ProjectProgressCanvas, type CanvasTrack } from "@/components/progress-canvas";
import { ActivityMap } from "@/components/activity-map";
import { buildActivityGrid } from "@/lib/activity";
import { Icon } from "@/components/icons";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { setTaskStatusAction } from "@/app/actions/projects";
import { checkInAction, checkOutAction } from "@/app/actions/attendance";
import {
  INTERN_STATUS_LABEL,
  PROJECT_STATUS_LABEL,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  type InternStatus,
  type ProjectStatus,
} from "@/lib/constants";
import {
  addDays,
  formatDate,
  formatHours,
  formatTime,
  hoursBetween,
  reviewAverage,
  startOfDay,
} from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  if (user.role === "INTERN") return <InternDashboard userId={user.id} internId={user.internProfile?.id ?? null} />;
  return <ManagerDashboard userName={user.name} role={user.role} />;
}

function greeting(): string {
  const hour = new Date().getUTCHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const PROJECT_TONES: Record<string, "violet" | "peach" | "amber" | "mint"> = {
  NOT_STARTED: "violet",
  IN_PROGRESS: "peach",
  ON_HOLD: "amber",
  COMPLETED: "mint",
};

/* -------------------------------------------------------------------------- */
/* Manager dashboard — HR, CEO and project leads                              */
/* -------------------------------------------------------------------------- */

async function ManagerDashboard({ userName, role }: { userName: string; role: string }) {
  const user = await requireUser();
  const [roster, projects] = await Promise.all([internRoster(user), projectBoard(user)]);

  const today = startOfDay(new Date());
  const weekStart = startOfWeek();
  const isLead = role === "LEAD";
  const firstName = userName.split(" ")[0];

  const teamIds = roster.map((intern) => intern.id);
  const openTasks =
    teamIds.length > 0
      ? await db.task.findMany({
          where: { assigneeId: { in: teamIds }, status: { not: "DONE" } },
          select: { assigneeId: true, status: true, dueDate: true, title: true },
        })
      : [];

  const scope = await scopedInternIds(user);
  const pendingLeave = await db.leaveRequest.count({
    where: { status: "PENDING", ...(scope === "all" ? {} : { internId: { in: scope } }) },
  });
  const activeInterns = roster.filter((intern) => intern.status === "ACTIVE");
  const paid = roster.filter((intern) => intern.paid).length;
  const unpaid = roster.length - paid;

  const projectStats = projects.map((project) => {
    const progress = computeProgress(project.milestones, project.tasks);
    return { project, progress, schedule: projectSchedule(project) };
  });

  const canvasTracks: CanvasTrack[] = projectStats
    .slice()
    .sort((a, b) => {
      const rank = (tone: string) => (tone === "danger" ? 0 : tone === "warning" ? 1 : 2);
      return rank(a.schedule.tone) - rank(b.schedule.tone);
    })
    .slice(0, 8)
    .map(({ project, progress, schedule }) => ({
      id: project.id,
      title: project.title,
      state: (project.status === "COMPLETED"
        ? "done"
        : schedule.late
          ? "risk"
          : project.status === "ON_HOLD"
            ? "hold"
            : "active") as CanvasTrack["state"],
      percent: progress.percent,
      schedule: schedule.label,
      due: formatDate(project.expectedEndDate),
      lead: project.lead.name,
      people: project.assignments.map((assignment) => assignment.intern.user.name),
      tasks: `${progress.doneTasks}/${progress.totalTasks} tasks`,
      milestones: progress.milestones.map((milestone) => ({
        id: milestone.id,
        title: milestone.title,
        dueLabel: milestone.dueDate ? formatDate(milestone.dueDate) : "No date",
        done: milestone.total > 0 && milestone.percent === 100,
      })),
    }));

  const overdueProjects = projectStats.filter(
    (item) => item.schedule.late && item.project.status !== "COMPLETED",
  );
  const liveProjects = projects.filter((project) => project.status === "IN_PROGRESS");

  const pipeline = projectStats
    .flatMap((item) => nextSteps(item.project, 3))
    .filter((step) => step.dueDate)
    .sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0))
    .slice(0, 6);

  const checkedInToday = await db.attendanceRecord.count({
    where: {
      date: today,
      checkIn: { not: null },
      ...(teamIds.length > 0 ? { internId: { in: teamIds } } : {}),
    },
  });

  /* Charts ---------------------------------------------------------------- */

  const delivered =
    projectStats.length > 0
      ? Math.round(projectStats.reduce((sum, item) => sum + item.progress.percent, 0) / projectStats.length)
      : 0;

  const statusCounts = ["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED"].map((status) => ({
    label: PROJECT_STATUS_LABEL[status as ProjectStatus],
    value: projects.filter((project) => project.status === status).length,
    tone: PROJECT_TONES[status],
  }));

  const taskCounts = (["TODO", "IN_PROGRESS", "BLOCKED", "DONE"] as const).map((status) => ({
    label: TASK_STATUS_LABEL[status],
    count: projects.reduce(
      (sum, project) => sum + project.tasks.filter((task) => task.status === status).length,
      0,
    ),
  }));

  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const teamHours = weekDays.map((day) => {
    let hours = 0;
    for (const intern of roster) {
      for (const record of intern.attendance) {
        if (record.date.getTime() === day.getTime() && record.checkIn && record.checkOut) {
          hours += hoursBetween(record.checkIn, record.checkOut);
        }
      }
    }
    return Math.round(hours * 10) / 10;
  });

  const activity = buildActivityGrid(
    roster.flatMap((intern) => intern.attendance),
    weekDays,
  );

  const missedCheckouts = roster.reduce(
    (sum, intern) => sum + summariseAttendance(intern.attendance).missedCheckouts,
    0,
  );
  const leaveDays = roster.reduce((sum, intern) => sum + summariseAttendance(intern.attendance).leave, 0);

  return (
    <div className="stack">
      <header className="dash-head reveal">
        <div className="dash-head-main">
          <div style={{ minWidth: 0 }}>
            <span className="chip" style={{ gap: 7 }}>
              <span className="chart-dot" style={{ background: "#141414" }} />
              {todayLabel()}
            </span>
            <h1 className="dash-title" style={{ marginTop: 14 }}>
              {greeting()}, {firstName}
            </h1>
            <p className="lede" style={{ marginTop: 12, maxWidth: 560 }}>
              {overdueProjects.length > 0
                ? `${overdueProjects.length} project${overdueProjects.length === 1 ? "" : "s"} past the expected date and ${pendingLeave} leave request${pendingLeave === 1 ? "" : "s"} waiting.`
                : `Everything is on track. ${checkedInToday} ${checkedInToday === 1 ? "person is" : "people are"} checked in today.`}
            </p>
            <div className="row" style={{ marginTop: 22 }}>
              {role === "HR" ? (
                <>
                  <Link href="/interns/new" className="btn btn-primary">
                    <Icon name="plus" size={15} /> Add intern
                  </Link>
                  <Link href="/projects/new" className="btn btn-outline">
                    New project
                  </Link>
                </>
              ) : null}
              {isLead ? (
                <Link href="/projects/new" className="btn btn-primary">
                  <Icon name="plus" size={15} /> New project
                </Link>
              ) : null}
              <Link href="/reports" className="btn btn-ghost">
                Open reports <Icon name="arrowRight" size={14} />
              </Link>
            </div>
          </div>

          <div style={{ display: "grid", justifyItems: "center", gap: 6 }}>
            <DonutChart
              segments={[
                { label: "Delivered", value: delivered, tone: "violet" },
                { label: "Remaining", value: 100 - delivered, color: "#ededea" },
              ]}
              centerValue={`${delivered}%`}
              centerLabel="Delivered"
              size={168}
              thickness={16}
              ariaLabel={`Portfolio progress: ${delivered} percent complete across ${projects.length} projects`}
            />
            <p className="list-meta" style={{ textAlign: "center", maxWidth: 170 }}>
              Average completion across {projects.length} project{projects.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </header>

      <div className="dash-kpis">
        <Stat
          index={0}
          icon="users"
          tone="violet"
          label={isLead ? "Team size" : "Active interns"}
          value={isLead ? roster.length : activeInterns.length}
          note={isLead ? `${activeInterns.length} active right now` : `${roster.length} on record`}
          href="/interns"
        />
        <Stat
          index={1}
          icon="layers"
          tone="peach"
          label="Live projects"
          value={liveProjects.length}
          note={`${projects.length} total · ${delivered}% average delivery`}
          href="/projects"
        />
        <Stat
          index={2}
          icon="warning"
          tone="amber"
          label="Past expected date"
          value={overdueProjects.length}
          note={overdueProjects.length > 0 ? "Needs a status review" : "Nothing overdue"}
          href="/projects"
        />
        <Stat
          index={3}
          icon="clock"
          tone="mint"
          label="Leave awaiting approval"
          value={pendingLeave}
          note={`${checkedInToday} checked in today`}
          href="/leave"
        />
        <Stat
          index={4}
          icon="check"
          tone="pink"
          label="Paid / unpaid"
          value={role === "LEAD" ? "—" : `${paid} / ${unpaid}`}
          note={role === "LEAD" ? "Visible to HR only" : "Across all records"}
          href={role === "LEAD" ? undefined : "/interns?paid=unpaid"}
        />
      </div>

      <div className="dash-grid">
        <div className="dash-col-7">
          <ActivityMap grid={activity} hint={`Check-ins by hour for the week of ${formatDate(weekStart)}.`} />
        </div>

        <section className="card dash-col-5 reveal" style={{ ["--i" as string]: 1 } as CSSProperties}>
          <SectionHead title="Portfolio status" description="Every project by current state." />
          <div className="dash-donut">
            <DonutChart
              segments={statusCounts}
              centerValue={projects.length}
              centerLabel="Projects"
              size={150}
              thickness={15}
              ariaLabel={`Project status split: ${statusCounts
                .map((item) => `${item.label} ${item.value}`)
                .join(", ")}`}
            />
            <ChartLegend items={statusCounts.map((item) => ({ label: item.label, value: item.value, tone: item.tone }))} />
          </div>
          <hr className="dash-divider" />
          <p className="list-meta" style={{ margin: 0 }}>
            Average delivery
          </p>
          <div style={{ marginTop: 10 }}>
            <ProgressRow value={delivered} />
          </div>
        </section>
      </div>

      <ProjectProgressCanvas tracks={canvasTracks} />

      <div className="dash-grid">
        <section className="card dash-col-5 reveal" style={{ ["--i" as string]: 0 } as CSSProperties}>
          <SectionHead title="Task distribution" description="All tasks across your projects." />
          <BarChart
            groups={taskCounts.map((item) => ({ label: item.label, values: [item.count] }))}
            series={[{ label: "Tasks", tone: "violet" }]}
            height={188}
            ariaLabel={`Tasks by status: ${taskCounts.map((item) => `${item.label} ${item.count}`).join(", ")}`}
          />
          <div className="dash-mini">
            {taskCounts.map((item) => (
              <div key={item.label} className="dash-mini-cell">
                <span className="list-meta">{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="card dash-col-7 reveal" style={{ ["--i" as string]: 2 } as CSSProperties}>
          <SectionHead title="Team hours" description={`Logged this week from ${formatDate(weekStart)}.`} />
          <AreaChart
            id="team-hours"
            tone="peach"
            unit="h"
            points={weekDays.map((day, index) => ({
              label: WEEKDAY[index],
              value: teamHours[index],
            }))}
            ariaLabel={`Team hours this week: ${teamHours.join(", ")}`}
          />
          <div className="row" style={{ marginTop: 12, gap: 16 }}>
            <span className="list-meta">Missed check-outs {missedCheckouts}</span>
            <span className="list-meta">Leave days {leaveDays}</span>
            <Link href="/attendance" className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }}>
              Attendance <Icon name="arrowRight" size={13} />
            </Link>
          </div>
        </section>
      </div>

      <section>
        <SectionHead
          title={isLead ? "My team, right now" : "Every intern, right now"}
          description="Current projects, open work and this week's attendance at a glance."
          action={
            <Link href="/interns" className="btn btn-ghost btn-sm">
              All intern records <Icon name="arrowRight" size={13} />
            </Link>
          }
        />
        {roster.length === 0 ? (
          <Empty
            title="No interns in your scope yet"
            body="Assign an intern to one of your projects and they will appear here."
          />
        ) : (
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th>Intern</th>
                    <th>Status</th>
                    <th>Projects</th>
                    <th>Open tasks</th>
                    <th>Avg. progress</th>
                    <th>This week</th>
                    <th>Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((intern) => {
                    const tasks = openTasks.filter((task) => task.assigneeId === intern.id);
                    const overdue = tasks.filter((task) => task.dueDate && task.dueDate < today).length;
                    const projectProgress = intern.assignments.map((assignment) => {
                      const project = projectStats.find((item) => item.project.id === assignment.project.id);
                      return project?.progress.percent ?? 0;
                    });
                    const average =
                      projectProgress.length > 0
                        ? projectProgress.reduce((sum, value) => sum + value, 0) / projectProgress.length
                        : 0;
                    const attendance = summariseAttendance(intern.attendance);

                    return (
                      <tr key={intern.id}>
                        <td>
                          <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                            <span className="avatar">
                              {intern.user.name
                                .split(" ")
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")}
                            </span>
                            <span style={{ minWidth: 0 }}>
                              <Link href={`/interns/${intern.id}`} className="cell-strong">
                                {intern.user.name}
                              </Link>
                              <div className="list-meta">{intern.university ?? "—"}</div>
                            </span>
                          </div>
                        </td>
                        <td>
                          <Badge tone={intern.status === "ACTIVE" ? "success" : intern.status === "COMPLETED" ? "info" : "neutral"}>
                            {INTERN_STATUS_LABEL[intern.status as InternStatus]}
                          </Badge>
                        </td>
                        <td>
                          <div className="stack-xs">
                            {intern.assignments.slice(0, 2).map((assignment) => (
                              <Link key={assignment.id} href={`/projects/${assignment.project.id}`} className="text-sm" style={{ color: "var(--ink-70)" }}>
                                {assignment.project.title}
                              </Link>
                            ))}
                            {intern.assignments.length > 2 ? (
                              <span className="list-meta">+{intern.assignments.length - 2} more</span>
                            ) : null}
                            {intern.assignments.length === 0 ? <span className="list-meta">Unassigned</span> : null}
                          </div>
                        </td>
                        <td className="cell-num">
                          {tasks.length === 0 ? (
                            <span className="list-meta">None</span>
                          ) : (
                            <span>
                              {tasks.length}
                              {overdue > 0 ? (
                                <span className="list-meta" style={{ color: "#ab372c" }}>
                                  {" "}· {overdue} overdue
                                </span>
                              ) : null}
                            </span>
                          )}
                        </td>
                        <td style={{ minWidth: 140 }}>
                          <ProgressRow value={average} tone={average >= 70 ? "success" : average < 30 ? "danger" : undefined} />
                        </td>
                        <td className="cell-num">
                          {attendance.present === 0 ? (
                            <span className="list-meta">No records</span>
                          ) : (
                            <>
                              {formatHours(attendance.hours * 60)}
                              <div className="list-meta">
                                {weekStart.toISOString().slice(5, 10)} · {attendance.present} day
                                {attendance.present === 1 ? "" : "s"}
                              </div>
                            </>
                          )}
                        </td>
                        <td>
                          <div className="row" style={{ gap: 4 }}>
                            {attendance.missedCheckouts > 0 ? (
                              <Badge tone="warning">{attendance.missedCheckouts} missed out</Badge>
                            ) : null}
                            {overdue > 0 ? <Badge tone="danger">{overdue} late</Badge> : null}
                            {attendance.missedCheckouts === 0 && overdue === 0 ? (
                              <span className="list-meta">Clear</span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section>
        <SectionHead
          title="Project progress"
          description="Automatic from completed tasks and milestones — expected versus actual dates."
          action={
            <Link href="/projects" className="btn btn-ghost btn-sm">
              All projects <Icon name="arrowRight" size={13} />
            </Link>
          }
        />
        {projectStats.length === 0 ? (
          <Empty title="No projects yet" body="Create a project to start tracking milestones and tasks." />
        ) : (
          <div className="grid-cards">
            {projectStats.slice(0, 6).map(({ project, progress, schedule }, index) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="card-link reveal"
                style={{ ["--i" as string]: index } as CSSProperties}
              >
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <p className="card-title" style={{ marginBottom: 4 }}>
                      {project.title}
                    </p>
                    <p className="list-meta">
                      {PROJECT_STATUS_LABEL[project.status as ProjectStatus]} · {project.lead.name}
                    </p>
                  </div>
                  <Badge tone={schedule.tone}>{schedule.label}</Badge>
                </div>
                <div style={{ marginTop: 18 }}>
                  <ProgressRow
                    value={progress.percent}
                    tone={schedule.tone === "danger" ? "danger" : progress.percent >= 70 ? "success" : undefined}
                  />
                  <p className="list-meta" style={{ marginTop: 8 }}>
                    {progress.doneTasks}/{progress.totalTasks} tasks · {schedule.detail}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="dash-grid">
        <section className="card dash-col-7">
          <SectionHead title="Next steps" description="Upcoming tasks and milestones by due date." />
          {pipeline.length === 0 ? (
            <Empty title="Nothing queued" body="Every open task has no due date yet." />
          ) : (
            <div className="list">
              {pipeline.map((step) => {
                const late = step.dueDate && step.dueDate < today;
                return (
                  <Link key={`${step.kind}-${step.id}`} href={`/projects/${step.projectId}`} className="list-row">
                    <span className="badge badge-neutral" style={{ flex: "0 0 auto" }}>
                      {step.kind === "task" ? "Task" : "Milestone"}
                    </span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span className="list-title" style={{ display: "block" }}>
                        {step.title}
                      </span>
                      <span className="list-meta">{step.projectTitle}</span>
                    </span>
                    <span className="list-meta" style={{ color: late ? "#ab372c" : undefined, whiteSpace: "nowrap" }}>
                      {formatDate(step.dueDate)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card dash-col-5">
          <SectionHead title="Attendance this week" description={`Week of ${formatDate(weekStart)}.`} />
          <div className="grid-stats" style={{ gap: 18, gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
            <div>
              <p className="eyebrow">Checked in today</p>
              <p className="metric" style={{ margin: "6px 0 0", fontSize: 32 }}>
                {checkedInToday}
              </p>
            </div>
            <div>
              <p className="eyebrow">Missed check-outs</p>
              <p className="metric" style={{ margin: "6px 0 0", fontSize: 32 }}>
                {missedCheckouts}
              </p>
            </div>
            <div>
              <p className="eyebrow">Days on leave</p>
              <p className="metric" style={{ margin: "6px 0 0", fontSize: 32 }}>
                {leaveDays}
              </p>
            </div>
          </div>
          <div className="row" style={{ marginTop: 20 }}>
            <Link href="/attendance" className="btn btn-outline btn-sm">
              Open attendance
            </Link>
            <Link href="/leave" className="btn btn-ghost btn-sm">
              Review leave
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Intern dashboard                                                           */
/* -------------------------------------------------------------------------- */

async function InternDashboard({ userId, internId }: { userId: string; internId: string | null }) {
  if (!internId) {
    return (
      <Empty
        title="Your intern record is not linked yet"
        body="Ask HR to create or link your intern profile, then reload this page."
      />
    );
  }

  const intern = await db.internProfile.findUnique({
    where: { id: internId },
    include: {
      user: { select: { name: true } },
      mentor: { select: { name: true } },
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
      attendance: { orderBy: { date: "desc" }, take: 30 },
      reviews: { where: { isFinal: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!intern) {
    return <Empty title="Intern record not found" body="Ask HR to check your account setup." />;
  }

  const tasks = await db.task.findMany({
    where: { assigneeId: internId },
    include: {
      project: { select: { id: true, title: true } },
      milestone: { select: { title: true } },
    },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  const today = startOfDay(new Date());
  const todayRecord = intern.attendance.find((record) => record.date.getTime() === today.getTime());
  const weekStart = startOfWeek();
  const weekAttendance = summariseAttendance(intern.attendance.filter((record) => record.date >= weekStart));
  const openTasks = tasks.filter((task) => task.status !== "DONE");
  const overdue = openTasks.filter((task) => task.dueDate && task.dueDate < today);
  const firstName = intern.user.name.split(" ")[0];

  const projectProgress = intern.assignments.map((assignment) => ({
    project: assignment.project,
    progress: computeProgress(assignment.project.milestones, assignment.project.tasks),
  }));

  const canvasTracks: CanvasTrack[] = projectProgress.map(({ project, progress }) => {
    const schedule = projectSchedule(project);
    return {
      id: project.id,
      title: project.title,
      state: (project.status === "COMPLETED"
        ? "done"
        : schedule.late
          ? "risk"
          : project.status === "ON_HOLD"
            ? "hold"
            : "active") as CanvasTrack["state"],
      percent: progress.percent,
      schedule: schedule.label,
      due: formatDate(project.expectedEndDate),
      lead: project.lead.name,
      people: [intern.user.name, project.lead.name],
      tasks: `${progress.doneTasks}/${progress.totalTasks} tasks`,
      milestones: progress.milestones.map((milestone) => ({
        id: milestone.id,
        title: milestone.title,
        dueLabel: milestone.dueDate ? formatDate(milestone.dueDate) : "No date",
        done: milestone.total > 0 && milestone.percent === 100,
      })),
    };
  });

  const upcoming = openTasks
    .filter((task) => task.dueDate)
    .sort((a, b) => (a.dueDate!.getTime() - b.dueDate!.getTime()))
    .slice(0, 4);

  const recentDays = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const weeklyHours = weekAttendance.hours;
  const weekTarget = 40;
  const weekPercent = Math.min(100, Math.round((weeklyHours / weekTarget) * 100));

  const dailyHours = recentDays.map((day) => {
    const record = intern.attendance.find((item) => item.date.getTime() === day.getTime());
    return {
      label: day.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      value: record?.checkIn && record.checkOut ? Math.round(hoursBetween(record.checkIn, record.checkOut) * 10) / 10 : 0,
    };
  });

  const taskMix = (["TODO", "IN_PROGRESS", "BLOCKED", "DONE"] as const).map((status) => ({
    label: TASK_STATUS_LABEL[status],
    value: tasks.filter((task) => task.status === status).length,
  }));

  const activity = buildActivityGrid(intern.attendance, recentDays);

  return (
    <div className="stack">
      <header className="dash-head reveal">
        <div className="dash-head-main">
          <div style={{ minWidth: 0 }}>
            <span className="chip" style={{ gap: 7 }}>
              <span className="chart-dot" style={{ background: "#3fae8c" }} />
              {todayLabel()}
            </span>
            <h1 className="dash-title" style={{ marginTop: 14 }}>
              {greeting()}, {firstName}
            </h1>
            <p className="lede" style={{ marginTop: 12, maxWidth: 520 }}>
              {openTasks.length === 0
                ? "You have no open tasks — check your project pipeline for what's next."
                : `${openTasks.length} open task${openTasks.length === 1 ? "" : "s"}${
                    overdue.length > 0 ? `, ${overdue.length} overdue` : ""
                  }. ${todayRecord?.checkIn ? "You're checked in." : "Remember to check in."}`}
            </p>
            <div className="row" style={{ marginTop: 22 }}>
              {!todayRecord?.checkIn ? (
                <form action={checkInAction}>
                  <button type="submit" className="btn btn-primary">
                    <Icon name="clock" size={15} /> Check in
                  </button>
                </form>
              ) : !todayRecord.checkOut ? (
                <form action={checkOutAction}>
                  <button type="submit" className="btn btn-primary">
                    <Icon name="clock" size={15} /> Check out
                  </button>
                </form>
              ) : (
                <Badge tone="success">Day complete</Badge>
              )}
              <Link href="/attendance" className="btn btn-outline">
                My attendance
              </Link>
              <Link href="/tasks" className="btn btn-ghost">
                All tasks <Icon name="arrowRight" size={14} />
              </Link>
            </div>
          </div>

          <div style={{ display: "grid", justifyItems: "center", gap: 6 }}>
            <DonutChart
              segments={[
                { label: "Logged", value: weekPercent, tone: "mint" },
                { label: "Remaining", value: 100 - weekPercent, color: "#ededea" },
              ]}
              centerValue={`${weekPercent}%`}
              centerLabel="This week"
              size={168}
              thickness={16}
              ariaLabel={`Weekly hours: ${weeklyHours} of ${weekTarget}`}
            />
            <p className="list-meta" style={{ textAlign: "center" }}>
              {formatHours(weeklyHours * 60)} of 40h logged
            </p>
          </div>
        </div>
      </header>

      <div className="dash-kpis">
        <Stat
          index={0}
          icon="check"
          tone="violet"
          label="Open tasks"
          value={openTasks.length}
          note={`${tasks.filter((task) => task.status === "BLOCKED").length} blocked`}
          href="/tasks"
        />
        <Stat
          index={1}
          icon="clock"
          tone="mint"
          label="Hours this week"
          value={formatHours(weekAttendance.hours * 60)}
          note={`Since ${formatDate(weekStart)}`}
          href="/attendance"
        />
        <Stat
          index={2}
          icon="layers"
          tone="peach"
          label="Projects"
          value={projectProgress.length}
          note={intern.assignments.map((a) => a.project.title).slice(0, 2).join(" · ") || "None yet"}
          href="/projects"
        />
        <Stat
          index={3}
          icon="star"
          tone="pink"
          label="Final score"
          value={intern.reviews[0] ? reviewAverage(intern.reviews[0]).toFixed(1) : "—"}
          note={intern.reviews[0] ? "Your final review" : "Available after completion"}
          href="/performance"
        />
      </div>

      <ProjectProgressCanvas
        tracks={canvasTracks}
        hint="Your projects as dotted tracks — completed milestones fill in as tasks are marked done."
      />

      <ActivityMap
        grid={activity}
        metric="hours"
        title="My activity map"
        hint="Every hour you were checked in over the last seven days."
        caption="Last 7 days"
        action={
          <Link href="/attendance" className="btn btn-ghost btn-sm">
            Attendance <Icon name="arrowRight" size={13} />
          </Link>
        }
      />

      <div style={{ display: "grid", gap: 18, gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))" }}>
        <section className="card reveal" style={{ ["--i" as string]: 0 } as CSSProperties}>
          <SectionHead title="My week" description="Hours logged over the last seven days." />
          <AreaChart
            id="my-hours"
            tone="mint"
            unit="h"
            points={dailyHours}
            ariaLabel={`Hours over the last seven days: ${dailyHours.map((day) => `${day.label} ${day.value}`).join(", ")}`}
          />
        </section>

        <section className="card reveal" style={{ ["--i" as string]: 1 } as CSSProperties}>
          <SectionHead title="Task mix" description="Everything assigned to you." />
          <div style={{ display: "grid", gap: 16, justifyItems: "center" }}>
            <DonutChart
              segments={taskMix.map((item, index) => ({
                ...item,
                tone: (["violet", "peach", "pink", "mint"] as const)[index],
              }))}
              centerValue={tasks.length}
              centerLabel="Tasks"
              size={170}
              ariaLabel={`Tasks: ${taskMix.map((item) => `${item.label} ${item.value}`).join(", ")}`}
            />
            <ChartLegend
              items={taskMix.map((item, index) => ({
                label: item.label,
                value: item.value,
                tone: (["violet", "peach", "pink", "mint"] as const)[index],
              }))}
            />
          </div>
        </section>
      </div>

      <section>
        <SectionHead
          title="My tasks"
          description="Update status as you work; progress rolls up to your projects automatically."
          action={
            <Link href="/tasks" className="btn btn-ghost btn-sm">
              All tasks <Icon name="arrowRight" size={13} />
            </Link>
          }
        />
        <div className="card" style={{ padding: "8px 20px" }}>
          {tasks.length === 0 ? (
            <Empty title="No tasks assigned" body="Your project lead will assign work here." />
          ) : (
            <div className="list">
              {tasks.slice(0, 7).map((task) => {
                const late = task.status !== "DONE" && task.dueDate && task.dueDate < today;
                return (
                  <div key={task.id} className="list-row">
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span className="list-title" style={{ display: "block" }}>
                        {task.title}
                      </span>
                      <span className="list-meta">
                        {task.project.title}
                        {task.milestone ? ` · ${task.milestone.title}` : ""} · {formatDate(task.dueDate)}
                        {late ? " · overdue" : ""}
                      </span>
                    </span>
                    <form action={setTaskStatusAction} className="row" style={{ gap: 0 }}>
                      <input type="hidden" name="taskId" value={task.id} />
                      <AutoSubmitSelect
                        name="status"
                        defaultValue={task.status}
                        label={`Status for ${task.title}`}
                        values={TASK_STATUSES.map((status) => ({ value: status, label: TASK_STATUS_LABEL[status] }))}
                      />
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <div style={{ display: "grid", gap: 18, gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <section>
          <SectionHead title="My projects" />
          {projectProgress.length === 0 ? (
            <Empty title="Not assigned to a project yet" />
          ) : (
            <div className="stack-sm">
              {projectProgress.map(({ project, progress }) => (
                <Link key={project.id} href={`/projects/${project.id}`} className="card-link">
                  <div className="row-between">
                    <p className="card-title">{project.title}</p>
                    <Badge tone="info">{PROJECT_STATUS_LABEL[project.status as ProjectStatus]}</Badge>
                  </div>
                  <p className="list-meta" style={{ margin: "2px 0 12px" }}>
                    Lead {project.lead.name} · {progress.doneTasks}/{progress.totalTasks} tasks done
                  </p>
                  <ProgressRow value={progress.percent} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionHead title="Coming up" description="Your next due tasks and milestones." />
          <div className="card">
            {upcoming.length === 0 ? (
              <p className="text-sm text-body">No dated tasks open right now.</p>
            ) : (
              <div className="list">
                {upcoming.map((task) => (
                  <div key={task.id} className="list-row">
                    <span className="tile tile-violet" style={{ width: 34, height: 34, flexBasis: 34, borderRadius: 12 }}>
                      <Icon name="calendar" size={15} />
                    </span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span className="list-title" style={{ display: "block" }}>
                        {task.title}
                      </span>
                      <span className="list-meta">{task.project.title}</span>
                    </span>
                    <span className="list-meta" style={{ whiteSpace: "nowrap" }}>
                      {formatDate(task.dueDate)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <section>
        <SectionHead title="Last seven days" description="Present, leave and absence at a glance." />
        <div className="card">
          <div className="row" style={{ gap: 8 }}>
            {recentDays.map((day) => {
              const record = intern.attendance.find((item) => item.date.getTime() === day.getTime());
              const tone =
                record?.status === "PRESENT"
                  ? "#3fae8c"
                  : record?.status === "LEAVE"
                    ? "#e3bb5f"
                    : record?.status === "ABSENT"
                      ? "#de7861"
                      : "#efefea";
              return (
                <div key={day.toISOString()} style={{ textAlign: "center", flex: 1 }}>
                  <div
                    title={record ? RECORD_LABEL[record.status] ?? record.status : "No record"}
                    style={{
                      height: 38,
                      borderRadius: 12,
                      background: tone,
                      opacity: record ? 0.9 : 0.6,
                      transition: "transform 200ms ease",
                    }}
                  />
                  <span className="list-meta">{day.toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" })}</span>
                </div>
              );
            })}
          </div>
          <div className="row" style={{ marginTop: 18, gap: 14 }}>
            <span className="list-meta">Present {weekAttendance.present}</span>
            <span className="list-meta">Leave {weekAttendance.leave}</span>
            <span className="list-meta">Absent {weekAttendance.absent}</span>
            <span className="list-meta">Missed check-outs {weekAttendance.missedCheckouts}</span>
            <Link href="/leave" className="btn btn-ghost btn-sm">
              Request leave
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const RECORD_LABEL: Record<string, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LEAVE: "Leave",
};

export const dynamic = "force-dynamic";
