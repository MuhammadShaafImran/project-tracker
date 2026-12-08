import Link from "next/link";
import type { CSSProperties } from "react";
import { Badge, Empty, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { AreaChart, BarChart, ChartLegend, DonutChart } from "@/components/charts";
import { ProjectProgressCanvas } from "@/components/progress-canvas";
import { ActivityMap } from "@/components/activity-map";
import { Icon } from "@/components/icons";
import { formatDate, formatHours, initials } from "@/lib/format";
import { summariseAttendance } from "@/lib/data";
import type { DashboardData } from "@/lib/dashboard-data";
import {
  INTERN_STATUS_LABEL,
  PROJECT_STATUS_LABEL,
  type InternStatus,
  type ProjectStatus,
} from "@/lib/constants";

const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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

function firstNameOf(name: string): string {
  return name.split(" ")[0];
}

/* -------------------------------------------------------------------------- */
/* Shared panels                                                              */
/* -------------------------------------------------------------------------- */

function PortfolioPanel({ data }: { data: DashboardData }) {
  return (
    <section className="card dash-col-5 reveal">
      <SectionHead title="Portfolio status" description="Every project by current state." />
      <div className="dash-donut">
        <DonutChart
          segments={data.statusCounts}
          centerValue={data.projects.length}
          centerLabel="Projects"
          size={150}
          thickness={15}
          ariaLabel={`Project status split: ${data.statusCounts
            .map((item) => `${item.label} ${item.value}`)
            .join(", ")}`}
        />
        <ChartLegend
          items={data.statusCounts.map((item) => ({
            label: item.label,
            value: item.value,
            tone: item.tone,
          }))}
        />
      </div>
      <hr className="dash-divider" />
      <p className="list-meta" style={{ margin: 0 }}>
        Average delivery
      </p>
      <div style={{ marginTop: 10 }}>
        <ProgressRow value={data.delivered} />
      </div>
    </section>
  );
}

function ActivityPanel({
  data,
  title,
  hint,
}: {
  data: DashboardData;
  title?: string;
  hint: string;
}) {
  return (
    <div className="dash-col-7">
      <ActivityMap grid={data.activity} title={title} hint={hint} />
    </div>
  );
}

function HoursPanel({ data }: { data: DashboardData }) {
  return (
    <section className="card dash-col-7 reveal" style={{ ["--i" as string]: 2 } as CSSProperties}>
      <SectionHead
        title="Team hours"
        description={`Logged this week from ${formatDate(data.weekStart)}.`}
      />
      <AreaChart
        id="team-hours"
        tone="peach"
        unit="h"
        points={data.weekDays.map((day, index) => ({ label: WEEKDAY[index], value: data.teamHours[index] }))}
        ariaLabel={`Team hours this week: ${data.teamHours.join(", ")}`}
      />
      <div className="row" style={{ marginTop: 12, gap: 16 }}>
        <span className="list-meta">Missed check-outs {data.missedCheckouts}</span>
        <span className="list-meta">Leave days {data.leaveDays}</span>
        <Link href="/attendance" className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }}>
          Attendance <Icon name="arrowRight" size={13} />
        </Link>
      </div>
    </section>
  );
}

function TaskMixPanel({ data, description }: { data: DashboardData; description: string }) {
  return (
    <section className="card dash-col-5 reveal">
      <SectionHead title="Task distribution" description={description} />
      <BarChart
        groups={data.taskCounts.map((item) => ({ label: item.label, values: [item.count] }))}
        series={[{ label: "Tasks", tone: "violet" }]}
        height={188}
        ariaLabel={`Tasks by status: ${data.taskCounts.map((item) => `${item.label} ${item.count}`).join(", ")}`}
      />
      <div className="dash-mini">
        {data.taskCounts.map((item) => (
          <div key={item.label} className="dash-mini-cell">
            <span className="list-meta">{item.label}</span>
            <strong>{item.count}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function PipelinePanel({ data }: { data: DashboardData }) {
  return (
    <section className="card dash-col-7">
      <SectionHead title="Next steps" description="Upcoming tasks and checkpoints by due date." />
      {data.pipeline.length === 0 ? (
        <Empty title="Nothing queued" body="Every open task has no due date yet." />
      ) : (
        <div className="list">
          {data.pipeline.map((step) => {
            const late = step.dueDate && step.dueDate < data.today;
            return (
              <Link key={`${step.kind}-${step.id}`} href={`/projects/${step.projectId}`} className="list-row">
                <span className="badge badge-neutral" style={{ flex: "0 0 auto" }}>
                  {step.kind === "task" ? "Task" : "Checkpoint"}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className="list-title" style={{ display: "block" }}>
                    {step.title}
                  </span>
                  <span className="list-meta">{step.projectTitle}</span>
                </span>
                <span className="list-meta" style={{ color: late ? "#b4432f" : undefined, whiteSpace: "nowrap" }}>
                  {formatDate(step.dueDate)}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function AttendancePanel({ data }: { data: DashboardData }) {
  return (
    <section className="card dash-col-5">
      <SectionHead title="Attendance this week" description={`Week of ${formatDate(data.weekStart)}.`} />
      <div className="grid-stats" style={{ gap: 18, gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
        <div>
          <p className="eyebrow">Checked in today</p>
          <p className="metric" style={{ margin: "6px 0 0", fontSize: 32 }}>
            {data.checkedInToday}
          </p>
        </div>
        <div>
          <p className="eyebrow">Missed check-outs</p>
          <p className="metric" style={{ margin: "6px 0 0", fontSize: 32 }}>
            {data.missedCheckouts}
          </p>
        </div>
        <div>
          <p className="eyebrow">Days on leave</p>
          <p className="metric" style={{ margin: "6px 0 0", fontSize: 32 }}>
            {data.leaveDays}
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
  );
}

function LeavePanel({ data, title = "Leave queue" }: { data: DashboardData; title?: string }) {
  return (
    <section className="card dash-col-5 reveal">
      <SectionHead
        title={title}
        description={
          data.pendingLeave > 0
            ? `${data.pendingLeave} request${data.pendingLeave === 1 ? "" : "s"} waiting for a decision.`
            : "Nothing waiting for a decision."
        }
        action={
          <Link href="/leave" className="btn btn-ghost btn-sm">
            Open <Icon name="arrowRight" size={13} />
          </Link>
        }
      />
      {data.pendingLeaveList.length === 0 ? (
        <p className="list-meta" style={{ margin: 0 }}>
          Every request has been decided.
        </p>
      ) : (
        <div className="list">
          {data.pendingLeaveList.map((row) => (
            <div key={row.id} className="list-row">
              <span className="avatar">{initials(row.internName)}</span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span className="list-title" style={{ display: "block" }}>
                  {row.internName}
                </span>
                <span className="list-meta">
                  {formatDate(row.startDate)} → {formatDate(row.endDate)} · {row.days} day
                  {row.days === 1 ? "" : "s"}
                </span>
              </span>
              <Badge tone="warning">Pending</Badge>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ProjectCards({ data }: { data: DashboardData }) {
  return (
    <section>
      <SectionHead
        title="Project progress"
        description="Automatic from completed tasks and checkpoints — expected versus actual dates."
        action={
          <Link href="/projects" className="btn btn-ghost btn-sm">
            All projects <Icon name="arrowRight" size={13} />
          </Link>
        }
      />
      {data.projectStats.length === 0 ? (
        <Empty title="No projects yet" body="Create a project to start tracking checkpoints and tasks." />
      ) : (
        <div className="grid-cards">
          {data.projectStats.slice(0, 6).map(({ project, progress, schedule }, index) => (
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
  );
}

function RosterTable({
  data,
  title,
  description,
}: {
  data: DashboardData;
  title: string;
  description: string;
}) {
  const projectStatsById = new Map(data.projectStats.map((item) => [item.project.id, item.progress.percent]));

  return (
    <section>
      <SectionHead
        title={title}
        description={description}
        action={
          <Link href="/interns" className="btn btn-ghost btn-sm">
            All records <Icon name="arrowRight" size={13} />
          </Link>
        }
      />
      {data.roster.length === 0 ? (
        <Empty
          title="No interns in this view yet"
          body="Assign an intern to a project and they will appear here."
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
                {data.roster.map((intern) => {
                  const tasks = data.openTasks.filter((task) => task.assigneeId === intern.id);
                  const overdue = tasks.filter((task) => task.dueDate && task.dueDate < data.today).length;
                  const progressValues = intern.assignments
                    .map((assignment) => projectStatsById.get(assignment.project.id))
                    .filter((value): value is number => typeof value === "number");
                  const average =
                    progressValues.length > 0
                      ? Math.round(progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length)
                      : 0;
                  const attendance = summariseAttendance(intern.attendance);

                  return (
                    <tr key={intern.id}>
                      <td>
                        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                          <span className="avatar">{initials(intern.user.name)}</span>
                          <span style={{ minWidth: 0 }}>
                            <Link href={`/interns/${intern.id}`} className="cell-strong">
                              {intern.user.name}
                            </Link>
                            <div className="list-meta">{intern.university ?? "—"}</div>
                          </span>
                        </div>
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
                      <td className="cell-num">
                        {intern.assignments.length}{" "}
                        <span className="list-meta">
                          {intern.assignments.length === 1 ? "project" : "projects"}
                        </span>
                      </td>
                      <td className="cell-num">
                        {tasks.length === 0 ? (
                          <span className="list-meta">None</span>
                        ) : (
                          <span>
                            {tasks.length}
                            {overdue > 0 ? (
                              <span className="list-meta" style={{ color: "#b4432f" }}>
                                {" "}· {overdue} overdue
                              </span>
                            ) : null}
                          </span>
                        )}
                      </td>
                      <td style={{ minWidth: 140 }}>
                        <ProgressRow
                          value={average}
                          tone={average >= 70 ? "success" : average < 30 ? "danger" : undefined}
                        />
                      </td>
                      <td className="cell-num">
                        {attendance.present === 0 ? (
                          <span className="list-meta">No records</span>
                        ) : (
                          <>
                            {formatHours(attendance.hours * 60)}
                            <div className="list-meta">
                              {attendance.present} day{attendance.present === 1 ? "" : "s"}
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
  );
}

function ProjectHealthTable({ data }: { data: DashboardData }) {
  return (
    <section>
      <SectionHead
        title="Project health"
        description="Every project, its lead and how delivery is tracking."
        action={
          <Link href="/projects" className="btn btn-ghost btn-sm">
            Portfolio <Icon name="arrowRight" size={13} />
          </Link>
        }
      />
      {data.projectStats.length === 0 ? (
        <Empty title="No projects yet" />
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
                  <th>Expected</th>
                  <th>Schedule</th>
                </tr>
              </thead>
              <tbody>
                {data.projectStats.map(({ project, progress, schedule }) => (
                  <tr key={project.id}>
                    <td>
                      <Link href={`/projects/${project.id}`} className="cell-strong">
                        {project.title}
                      </Link>
                      <div className="list-meta">
                        {project.type === "SHARED" ? "Shared" : "Independent"} ·{" "}
                        {project.assignments.length} intern{project.assignments.length === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>{project.lead.name}</td>
                    <td>
                      <Badge tone={project.status === "COMPLETED" ? "success" : "info"}>
                        {PROJECT_STATUS_LABEL[project.status as ProjectStatus]}
                      </Badge>
                    </td>
                    <td style={{ minWidth: 140 }}>
                      <ProgressRow value={progress.percent} />
                    </td>
                    <td className="list-meta">{formatDate(project.expectedEndDate)}</td>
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
  );
}

function LeadLoadPanel({ data }: { data: DashboardData }) {
  return (
    <section className="card dash-col-5 reveal">
      <SectionHead title="Delivery by lead" description="Portfolio ownership across the company." />
      {data.leadLoad.length === 0 ? (
        <p className="list-meta">No project leads with projects yet.</p>
      ) : (
        <div className="list">
          {data.leadLoad.map((lead) => (
            <div key={lead.id} className="list-row">
              <span className="avatar">{initials(lead.name)}</span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span className="list-title" style={{ display: "block" }}>
                  {lead.name}
                </span>
                <span className="list-meta">
                  {lead.projects} project{lead.projects === 1 ? "" : "s"} · {lead.people} intern
                  {lead.people === 1 ? "" : "s"}
                  {lead.atRisk > 0 ? ` · ${lead.atRisk} at risk` : ""}
                </span>
              </span>
              <ProgressRow value={lead.progress} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function HeroDonut({ data, label }: { data: DashboardData; label: string }) {
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 6 }}>
      <DonutChart
        segments={[
          { label: "Delivered", value: data.delivered, tone: "violet" },
          { label: "Remaining", value: 100 - data.delivered, color: "#ede6e0" },
        ]}
        centerValue={`${data.delivered}%`}
        centerLabel="Delivered"
        size={168}
        thickness={16}
        ariaLabel={`${label}: ${data.delivered} percent complete across ${data.projects.length} projects`}
      />
      <p className="list-meta" style={{ textAlign: "center", maxWidth: 170 }}>
        {label}
      </p>
    </div>
  );
}

/* Overlapping team faces, as in the reference header and card footers. */
function AvatarRow({ names, more }: { names: string[]; more?: number }) {
  return (
    <span className="avatar-row">
      {names.map((name) => (
        <span key={name} className="avatar" title={name}>
          {initials(name)}
        </span>
      ))}
      {more && more > 0 ? <span className="avatar-more">+{more}</span> : null}
    </span>
  );
}

function BoardHead({
  userName,
  roleLabel,
  middle,
  teamNames,
  teamMore,
}: {
  userName: string;
  roleLabel: string;
  middle: string;
  teamNames: string[];
  teamMore?: number;
}) {
  return (
    <div className="board-head reveal">
      <div className="board-greet">
        <span className="greet-avatar">{initials(userName)}</span>
        <div style={{ minWidth: 0 }}>
          <h1 className="dash-title">Hi, {firstNameOf(userName)}!</h1>
          <p className="board-greet-sub">{roleLabel}</p>
        </div>
      </div>
      <p className="board-head-title">{middle}</p>
      <div className="board-head-side">
        <span className="board-head-label">Team</span>
        <AvatarRow names={teamNames} more={teamMore} />
      </div>
    </div>
  );
}

/* Left rail: project pill, the big score, and the single yellow card. */
function RailPanel({ data }: { data: DashboardData }) {
  const weekHours = Math.round(data.teamHours.reduce((sum, hours) => sum + hours, 0));

  return (
    <div className="rail">
      <Link href="/projects" className="rail-project">
        <span className="rail-project-icon">
          <Icon name="layers" size={17} />
        </span>
        <span className="rail-project-text">
          <span className="rail-project-title">Portfolio</span>
          <span className="rail-project-sub">
            {data.projects.length} projects · {data.liveProjects} live
          </span>
        </span>
        <Icon name="arrowRight" size={15} />
      </Link>

      <div className="rail-score">
        <p className="rail-score-value">{data.delivered}%</p>
        <p className="rail-score-caption">Average completion across the portfolio</p>
      </div>

      <div className="rail-activity">
        <div className="rail-activity-head">
          <p className="rail-activity-title">Project activity</p>
          <span className="rail-activity-badge">This week</span>
        </div>
        <div className="rail-activity-stats">
          <div>
            <p className="rail-stat-value">{weekHours}h</p>
            <p className="rail-stat-label">Logged</p>
          </div>
          <div>
            <p className="rail-stat-value">{data.checkedInToday}</p>
            <p className="rail-stat-label">Checked in</p>
          </div>
          <div>
            <p className="rail-stat-value">{data.openTaskTotal}</p>
            <p className="rail-stat-label">Open tasks</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Centre: today's work as a stack of cards. */
function TodayTasks({ data }: { data: DashboardData }) {
  const steps = data.pipeline.slice(0, 4);
  const faces = data.roster.slice(0, 3).map((intern) => intern.user.name);

  if (steps.length === 0) {
    return <Empty title="Nothing queued" body="Every open task has no due date yet." />;
  }

  return (
    <div className="task-stack">
      {steps.map((step, index) => {
        const late = step.dueDate ? step.dueDate < data.today : false;
        return (
          <article
            key={`${step.kind}-${step.id}`}
            className="task-card reveal"
            style={{ ["--i" as string]: index } as CSSProperties}
          >
            <div className="task-card-top">
              <span className="task-card-icon">
                <Icon name={step.kind === "task" ? "check" : "flag"} size={16} />
              </span>
              <h2 className="task-card-title">{step.title}</h2>
              <span className="row" style={{ gap: 6 }}>
                {late ? <Badge tone="danger">High priority</Badge> : null}
                <Badge tone="warning">{step.kind === "task" ? "Task" : "Checkpoint"}</Badge>
              </span>
            </div>

            <div className="task-meta">
              <div>
                <p className="task-meta-label">Project</p>
                <p className="task-meta-value">{step.projectTitle}</p>
              </div>
              <div>
                <p className="task-meta-label">Due</p>
                <p className="task-meta-value">{formatDate(step.dueDate)}</p>
              </div>
              <div>
                <p className="task-meta-label">Status</p>
                <p
                  className="task-meta-value"
                  style={late ? { color: "var(--color-critical-deep)" } : undefined}
                >
                  {late ? "Overdue" : "On track"}
                </p>
              </div>
            </div>

            <div className="task-card-foot">
              <AvatarRow names={faces} more={data.roster.length - faces.length} />
              <span className="list-meta">Ready to start?</span>
              <Link href={`/projects/${step.projectId}`} className="btn btn-primary btn-sm">
                Open <Icon name="arrowRight" size={13} />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* Right rail: quick requests, then one violet insight card. */
function QuickRequests({ data }: { data: DashboardData }) {
  const max = Math.max(1, ...data.teamHours);
  const weekHours = Math.round(data.teamHours.reduce((sum, hours) => sum + hours, 0));
  const spark = data.teamHours
    .map((hours, index) => {
      const x = data.teamHours.length > 1 ? (index / (data.teamHours.length - 1)) * 100 : 0;
      const y = 34 - (hours / max) * 30;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="quick">
      <div className="quick-head">
        <h2 className="quick-title">Quick requests</h2>
        <Link href="/leave" className="btn btn-ghost btn-sm">
          <Icon name="plus" size={13} /> Review
        </Link>
      </div>

      {data.pendingLeaveList.length === 0 ? (
        <p className="list-meta">Nothing waiting for a decision.</p>
      ) : (
        <div className="quick-list">
          {data.pendingLeaveList.slice(0, 3).map((row) => (
            <Link key={row.id} href="/leave" className="quick-row">
              <span>
                {row.internName} · {row.days} day{row.days === 1 ? "" : "s"} from {formatDate(row.startDate)}
              </span>
              <Icon name="arrowRight" size={14} />
            </Link>
          ))}
        </div>
      )}

      <div className="insight-card">
        <span className="insight-pill">Weekly insight</span>
        <p className="insight-text">{weekHours}h logged across the team this week.</p>
        <svg
          className="insight-spark"
          viewBox="0 0 100 38"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={spark}
            fill="none"
            stroke="var(--color-insight)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <Link href="/reports" className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }}>
          Open reports <Icon name="arrowRight" size={13} />
        </Link>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* HR — people operations                                                     */
/* -------------------------------------------------------------------------- */

export function HrDashboard({ data, userName }: { data: DashboardData; userName: string }) {
  const paid = data.roster.filter((intern) => intern.paid).length;

  return (
    <div className="stack">
      <BoardHead
        userName={userName}
        roleLabel={`HR console · ${todayLabel()}`}
        middle="Today's tasks"
        teamNames={data.roster.slice(0, 4).map((intern) => intern.user.name)}
        teamMore={Math.max(0, data.roster.length - 4)}
      />

      <p className="lede" style={{ margin: "-8px 0 0", maxWidth: 620 }}>
        {data.pendingLeave > 0
          ? `${data.pendingLeave} leave request${data.pendingLeave === 1 ? "" : "s"} to decide and ${data.missedCheckouts} attendance flag${data.missedCheckouts === 1 ? "" : "s"} to clear.`
          : `People operations are clear today. ${data.checkedInToday} ${data.checkedInToday === 1 ? "person is" : "people are"} checked in.`}
      </p>

      <div className="dash-board">
        <RailPanel data={data} />
        <TodayTasks data={data} />
        <QuickRequests data={data} />
      </div>

      <div className="dash-kpis">
        <Stat index={0} icon="users" tone="violet" label="Active interns" value={data.activeInterns} note={`${data.roster.length} on record`} href="/interns" />
        <Stat index={1} icon="calendar" tone="amber" label="Leave awaiting approval" value={data.pendingLeave} note={`${data.onLeaveToday} on leave today`} href="/leave" />
        <Stat index={2} icon="warning" tone="pink" label="Attendance flags" value={data.missedCheckouts} note="Missed check-outs this week" href="/attendance" />
        <Stat index={3} icon="check" tone="mint" label="Paid / unpaid" value={`${paid} / ${data.roster.length - paid}`} note="Across all records" href="/interns?paid=unpaid" />
        <Stat index={4} icon="layers" tone="peach" label="Live projects" value={data.liveProjects} note={`${data.overdueProjects} past expected date`} href="/projects" />
      </div>

      <ProjectProgressCanvas
        tracks={data.canvasTracks}
        today={new Date().toISOString()}
        hint="The full process for every project — checkpoints, delivery pace and projected dates."
      />

      <RosterTable
        data={data}
        title="Every intern, right now"
        description="Current load, open work and this week's attendance at a glance."
      />

      <div className="dash-grid">
        <TaskMixPanel data={data} description="All tasks across every project." />
        <ActivityPanel
          data={data}
          hint={`Check-ins by hour for the week of ${formatDate(data.weekStart)}.`}
        />
      </div>

      <div className="dash-grid">
        <HoursPanel data={data} />
        <AttendancePanel data={data} />
      </div>

      <ProjectCards data={data} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CEO — read-only company overview                                           */
/* -------------------------------------------------------------------------- */

export function CeoDashboard({ data, userName }: { data: DashboardData; userName: string }) {
  return (
    <div className="stack">
      <header className="dash-head reveal">
        <div className="dash-head-main">
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <span className="chip" style={{ gap: 7 }}>
                <span className="chart-dot" style={{ background: "#6c63d8" }} />
                {todayLabel()}
              </span>
              <span className="role-chip">Company overview · read only</span>
            </div>
            <h1
              className="dash-title"
              style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12 }}
            >
              <span className="greet-avatar">{initials(userName)}</span>
              Hi, {firstNameOf(userName)}!
            </h1>
            <p className="lede" style={{ marginTop: 12, maxWidth: 580 }}>
              {data.overdueProjects > 0
                ? `${data.projects.length} projects in the portfolio, ${data.overdueProjects} past the expected date and ${data.delivered}% average delivery.`
                : `The portfolio is on plan: ${data.projects.length} projects at ${data.delivered}% average delivery, ${data.activeInterns} interns active.`}
            </p>
            <div className="row" style={{ marginTop: 22 }}>
              <Link href="/reports" className="btn btn-outline">
                Company reports <Icon name="arrowRight" size={14} />
              </Link>
              <Link href="/team" className="btn btn-ghost">
                Organisation
              </Link>
            </div>
          </div>
          <HeroDonut data={data} label="Portfolio delivery across the company" />
        </div>
      </header>

      <div className="dash-kpis">
        <Stat index={0} icon="layers" tone="violet" label="Portfolio delivery" value={`${data.delivered}%`} note={`${data.projects.length} projects`} href="/projects" />
        <Stat index={1} icon="sparkle" tone="peach" label="Live projects" value={data.liveProjects} note={`${data.statusCounts.find((item) => item.label === "Completed")?.value ?? 0} completed`} href="/projects" />
        <Stat index={2} icon="warning" tone="pink" label="Past expected date" value={data.overdueProjects} note={data.overdueProjects > 0 ? "Needs a delivery review" : "Nothing overdue"} href="/projects" />
        <Stat index={3} icon="users" tone="mint" label="Active interns" value={data.activeInterns} note={`${data.roster.length} on record`} href="/team" />
        <Stat index={4} icon="star" tone="amber" label="Project leads" value={data.leadCount} note={`${data.leadLoad.length} with active projects`} href="/team" />
      </div>

      <div className="dash-grid">
        <PortfolioPanel data={data} />
        <HoursPanel data={data} />
      </div>

      <ProjectProgressCanvas
        tracks={data.canvasTracks}
        today={new Date().toISOString()}
        hint="Company-wide delivery: every checkpoint, the pace of work and projected finish dates."
      />

      <ProjectHealthTable data={data} />

      <div className="dash-grid">
        <ActivityPanel
          data={data}
          title="Company activity map"
          hint={`When people are actually logged in, week of ${formatDate(data.weekStart)}.`}
        />
        <LeadLoadPanel data={data} />
      </div>

      <RosterTable
        data={data}
        title="Organisation snapshot"
        description="Read-only view of every intern, their load and attendance."
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Project lead — delivery desk                                               */
/* -------------------------------------------------------------------------- */

export function LeadDashboard({ data, userName }: { data: DashboardData; userName: string }) {
  return (
    <div className="stack">
      <header className="dash-head reveal">
        <div className="dash-head-main">
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <span className="chip" style={{ gap: 7 }}>
                <span className="chart-dot" style={{ background: "#5fa88f" }} />
                {todayLabel()}
              </span>
              <span className="role-chip">Delivery desk</span>
            </div>
            <h1
              className="dash-title"
              style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12 }}
            >
              <span className="greet-avatar">{initials(userName)}</span>
              Hi, {firstNameOf(userName)}!
            </h1>
            <p className="lede" style={{ marginTop: 12, maxWidth: 560 }}>
              {data.overdueProjects > 0
                ? `${data.overdueProjects} of your projects ${data.overdueProjects === 1 ? "is" : "are"} past the expected date. ${data.openTaskTotal} open tasks across ${data.roster.length} team members.`
                : `${data.openTaskTotal} open tasks across ${data.roster.length} team members. ${data.pendingLeave} leave request${data.pendingLeave === 1 ? "" : "s"} awaiting you.`}
            </p>
            <div className="row" style={{ marginTop: 22, flexWrap: "wrap" }}>
              <Link href="/projects/new" className="btn btn-primary">
                <Icon name="plus" size={15} /> New project
              </Link>
              <Link href="/team" className="btn btn-outline">
                My team
              </Link>
              <Link href="/reports" className="btn btn-ghost">
                Team reports <Icon name="arrowRight" size={14} />
              </Link>
            </div>
          </div>
          <HeroDonut data={data} label="Average delivery across your projects" />
        </div>
      </header>

      <div className="dash-kpis">
        <Stat index={0} icon="layers" tone="violet" label="My projects" value={data.projects.length} note={`${data.liveProjects} in progress`} href="/projects" />
        <Stat index={1} icon="warning" tone="pink" label="At risk" value={data.overdueProjects} note={data.overdueProjects > 0 ? "Past the expected date" : "Nothing overdue"} href="/projects" />
        <Stat index={2} icon="users" tone="mint" label="Team size" value={data.roster.length} note={`${data.activeInterns} active right now`} href="/team" />
        <Stat index={3} icon="check" tone="peach" label="Open tasks" value={data.openTaskTotal} note={`${data.blockedTasks} blocked`} href="/tasks" />
        <Stat index={4} icon="calendar" tone="amber" label="Leave requests" value={data.pendingLeave} note="Awaiting your decision" href="/leave" />
      </div>

      <ProjectProgressCanvas
        tracks={data.canvasTracks}
        today={new Date().toISOString()}
        hint="Your projects end to end — click a checkpoint to see its tasks, dates and projected landing."
      />

      <div className="dash-grid">
        <ActivityPanel
          data={data}
          title="Team activity map"
          hint={`When your team is actually logged in, week of ${formatDate(data.weekStart)}.`}
        />
        <LeavePanel data={data} title="Leave requests" />
      </div>

      <RosterTable
        data={data}
        title="My team, right now"
        description="Load, open work and this week's attendance for everyone on your projects."
      />

      <div className="dash-grid">
        <TaskMixPanel data={data} description="Tasks across your projects." />
        <HoursPanel data={data} />
      </div>

      <div className="dash-grid">
        <PipelinePanel data={data} />
        <AttendancePanel data={data} />
      </div>

      <ProjectCards data={data} />
    </div>
  );
}
