import Link from "next/link";
import type { CSSProperties } from "react";
import { db } from "@/lib/db";
import { computeProgress } from "@/lib/progress";
import { summariseAttendance, startOfWeek } from "@/lib/data";
import { canvasTrackOf } from "@/lib/dashboard-data";
import { Badge, Empty, ProgressRow, SectionHead, Stat } from "@/components/ui";
import { AreaChart, ChartLegend, DonutChart } from "@/components/charts";
import { ProjectProgressCanvas } from "@/components/progress-canvas";
import { ActivityMap } from "@/components/activity-map";
import { buildActivityGrid } from "@/lib/activity";
import { Icon } from "@/components/icons";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { setTaskStatusAction } from "@/app/actions/projects";
import { checkInAction, checkOutAction } from "@/app/actions/attendance";
import {
  PROJECT_STATUS_LABEL,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  type ProjectStatus,
} from "@/lib/constants";
import { addDays, formatDate, formatHours, hoursBetween, reviewAverage, startOfDay } from "@/lib/format";

const RECORD_LABEL: Record<string, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LEAVE: "Leave",
};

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

export async function InternDashboard({ internId }: { internId: string | null }) {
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
      attendance: { orderBy: { date: "desc" }, take: 40 },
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
  const weekEnd = addDays(weekStart, 7);
  const weekRecords = intern.attendance.filter(
    (record) => record.date >= weekStart && record.date < weekEnd,
  );
  const weekAttendance = summariseAttendance(weekRecords);
  const openTasks = tasks.filter((task) => task.status !== "DONE");
  const overdue = openTasks.filter((task) => task.dueDate && task.dueDate < today);
  const firstName = intern.user.name.split(" ")[0];

  const projectProgress = intern.assignments.map((assignment) => ({
    project: assignment.project,
    progress: computeProgress(assignment.project.milestones, assignment.project.tasks),
  }));

  const canvasTracks = projectProgress.map(({ project }) => ({
    ...canvasTrackOf(project),
    people: [intern.user.name, project.lead.name],
  }));

  const upcoming = openTasks
    .filter((task) => task.dueDate)
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
    .slice(0, 4);

  const recentDays = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const weeklyHours = weekAttendance.hours;
  // Contracted hours come from the intern record; 40h is only the default.
  const weekTarget = intern.hoursPerWeek > 0 ? intern.hoursPerWeek : 40;
  const weekPercent = Math.min(100, Math.round((weeklyHours / weekTarget) * 100));

  const dailyHours = recentDays.map((day) => {
    const record = intern.attendance.find((item) => item.date.getTime() === day.getTime());
    return {
      label: day.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      value:
        record?.checkIn && record.checkOut
          ? Math.round(hoursBetween(record.checkIn, record.checkOut) * 10) / 10
          : 0,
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
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <span className="chip" style={{ gap: 7 }}>
                <span className="chart-dot" style={{ background: "#3fae8c" }} />
                {todayLabel()}
              </span>
              <span className="role-chip">Intern workspace</span>
            </div>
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
              {formatHours(weeklyHours * 60)} of {weekTarget}h logged
            </p>
          </div>
        </div>
      </header>

      <div className="dash-kpis">
        <Stat index={0} icon="check" tone="violet" label="Open tasks" value={openTasks.length} note={`${tasks.filter((task) => task.status === "BLOCKED").length} blocked`} href="/tasks" />
        <Stat index={1} icon="clock" tone="mint" label="Hours this week" value={formatHours(weekAttendance.hours * 60)} note={`Since ${formatDate(weekStart)}`} href="/attendance" />
        <Stat index={2} icon="layers" tone="peach" label="Projects" value={projectProgress.length} note={intern.assignments.map((a) => a.project.title).slice(0, 2).join(" · ") || "None yet"} href="/projects" />
        <Stat index={3} icon="star" tone="pink" label="Final score" value={intern.reviews[0] ? reviewAverage(intern.reviews[0]).toFixed(1) : "—"} note={intern.reviews[0] ? "Your final review" : "Available after completion"} href="/performance" />
      </div>

      <ProjectProgressCanvas
        tracks={canvasTracks}
        today={new Date().toISOString()}
        hint="Your projects end to end — click a checkpoint to see its tasks and projected date."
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
          <SectionHead title="Coming up" description="Your next due tasks and checkpoints." />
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
          <div className="row" style={{ marginTop: 18, gap: 14, flexWrap: "wrap" }}>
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
