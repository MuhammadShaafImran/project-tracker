import type { SessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { internRoster, projectBoard, startOfWeek, summariseAttendance, type BoardProject, type RosterIntern } from "@/lib/data";
import { computeProgress, nextSteps, projectSchedule, type NextStep, type Progress, type Schedule } from "@/lib/progress";
import { scopedInternIds } from "@/lib/rbac";
import { addDays, formatDate, hoursBetween, leaveDays, startOfDay } from "@/lib/format";
import { buildActivityGrid, type ActivityGrid } from "@/lib/activity";
import type { CanvasMilestone, CanvasTrack } from "@/components/progress-canvas";
import { PROJECT_STATUS_LABEL, TASK_STATUS_LABEL, type ProjectStatus } from "@/lib/constants";

export type ProjectStat = {
  project: BoardProject;
  progress: Progress;
  schedule: Schedule;
};

export type DashboardData = {
  roster: RosterIntern[];
  projects: BoardProject[];
  projectStats: ProjectStat[];
  canvasTracks: CanvasTrack[];
  activity: ActivityGrid;
  weekDays: Date[];
  weekStart: Date;
  today: Date;
  teamHours: number[];
  pipeline: NextStep[];
  openTasks: { assigneeId: string | null; status: string; dueDate: Date | null; title: string }[];
  pendingLeave: number;
  pendingLeaveList: { id: string; internName: string; startDate: Date; endDate: Date; days: number; reason: string }[];
  checkedInToday: number;
  missedCheckouts: number;
  leaveDays: number;
  onLeaveToday: number;
  delivered: number;
  statusCounts: { label: string; value: number; tone: "violet" | "peach" | "amber" | "mint" }[];
  taskCounts: { label: string; count: number }[];
  activeInterns: number;
  overdueProjects: number;
  liveProjects: number;
  openTaskTotal: number;
  blockedTasks: number;
  leadCount: number;
  leadLoad: { id: string; name: string; projects: number; people: number; progress: number; atRisk: number }[];
};

const PROJECT_TONES: Record<string, "violet" | "peach" | "amber" | "mint"> = {
  NOT_STARTED: "violet",
  IN_PROGRESS: "peach",
  ON_HOLD: "amber",
  COMPLETED: "mint",
};

type CanvasTaskInput = {
  id: string;
  title: string;
  status: string;
  dueDate: Date | null;
  milestoneId: string | null;
  assigneeId: string | null;
};

type CanvasProject = {
  id: string;
  title: string;
  status: string;
  startDate: Date;
  expectedEndDate: Date;
  actualEndDate: Date | null;
  lead: { id?: string; name: string };
  milestones: {
    id: string;
    title: string;
    dueDate: Date | null;
    position: number;
    status: string;
    tasks: CanvasTaskInput[];
  }[];
  tasks: CanvasTaskInput[];
  assignments?: { internId: string; intern: { user: { name: string } } }[];
};

export function canvasTrackOf(project: CanvasProject): CanvasTrack {
  const progress = computeProgress(project.milestones, project.tasks);
  const schedule = projectSchedule(project);
  const assignments = project.assignments ?? [];
  const peopleById = new Map(
    assignments.map((assignment) => [assignment.internId, assignment.intern.user.name]),
  );

  const milestones: CanvasMilestone[] = project.milestones.map((milestone) => {
    const total = milestone.tasks.length;
    const doneCount = milestone.tasks.filter((task) => task.status === "DONE").length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
    return {
      id: milestone.id,
      title: milestone.title,
      dueLabel: milestone.dueDate ? formatDate(milestone.dueDate) : "No date",
      dueDate: milestone.dueDate ? milestone.dueDate.toISOString() : null,
      done: total > 0 && doneCount === total,
      percent,
      total,
      doneCount,
      status: milestone.status,
      tasks: milestone.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        status: task.status,
        dueLabel: task.dueDate ? formatDate(task.dueDate) : "No date",
        assignee: task.assigneeId ? peopleById.get(task.assigneeId) ?? null : null,
      })),
    };
  });

  return {
    id: project.id,
    title: project.title,
    state:
      project.status === "COMPLETED"
        ? "done"
        : schedule.late
          ? "risk"
          : project.status === "ON_HOLD"
            ? "hold"
            : "active",
    percent: progress.percent,
    schedule: schedule.label,
    due: formatDate(project.expectedEndDate),
    startDate: project.startDate.toISOString(),
    expectedEndDate: project.expectedEndDate.toISOString(),
    lead: project.lead.name,
    people: assignments.map((assignment) => assignment.intern.user.name),
    tasks: `${progress.doneTasks}/${progress.totalTasks} tasks`,
    milestones,
  };
}

/** Everything the role dashboards need, loaded once per request. */
export async function loadDashboardData(user: SessionUser): Promise<DashboardData> {
  const [roster, projects] = await Promise.all([internRoster(user), projectBoard(user)]);

  const today = startOfDay(new Date());
  const weekStart = startOfWeek();
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const teamIds = roster.map((intern) => intern.id);

  const [openTasks, scope, leadCount] = await Promise.all([
    teamIds.length > 0
      ? db.task.findMany({
          where: { assigneeId: { in: teamIds }, status: { not: "DONE" } },
          select: { assigneeId: true, status: true, dueDate: true, title: true },
        })
      : Promise.resolve([]),
    scopedInternIds(user),
    db.user.count({ where: { role: "LEAD", isActive: true } }),
  ]);

  const [pendingLeave, pendingLeaveRows, checkedInToday] = await Promise.all([
    db.leaveRequest.count({
      where: { status: "PENDING", ...(scope === "all" ? {} : { internId: { in: scope } }) },
    }),
    db.leaveRequest.findMany({
      where: { status: "PENDING", ...(scope === "all" ? {} : { internId: { in: scope } }) },
      include: { intern: { include: { user: { select: { name: true } } } } },
      orderBy: { startDate: "asc" },
      take: 5,
    }),
    db.attendanceRecord.count({
      where: {
        date: today,
        checkIn: { not: null },
        ...(teamIds.length > 0 ? { internId: { in: teamIds } } : {}),
      },
    }),
  ]);

  const projectStats: ProjectStat[] = projects.map((project) => ({
    project,
    progress: computeProgress(project.milestones, project.tasks),
    schedule: projectSchedule(project),
  }));

  const delivered =
    projectStats.length > 0
      ? Math.round(
          projectStats.reduce((sum, item) => sum + item.progress.percent, 0) / projectStats.length,
        )
      : 0;

  const pipeline = projectStats
    .flatMap((item) => nextSteps(item.project, 3))
    .filter((step) => step.dueDate)
    .sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0))
    .slice(0, 6);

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

  const statusCounts = (["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED"] as const).map(
    (status) => ({
      label: PROJECT_STATUS_LABEL[status as ProjectStatus],
      value: projects.filter((project) => project.status === status).length,
      tone: PROJECT_TONES[status],
    }),
  );

  const taskCounts = (["TODO", "IN_PROGRESS", "BLOCKED", "DONE"] as const).map((status) => ({
    label: TASK_STATUS_LABEL[status],
    count: projects.reduce(
      (sum, project) => sum + project.tasks.filter((task) => task.status === status).length,
      0,
    ),
  }));

  const leadMap = new Map<
    string,
    { id: string; name: string; projects: number; people: Set<string>; progress: number; atRisk: number }
  >();
  for (const item of projectStats) {
    const lead = item.project.lead;
    const entry =
      leadMap.get(lead.id) ??
      { id: lead.id, name: lead.name, projects: 0, people: new Set<string>(), progress: 0, atRisk: 0 };
    entry.projects += 1;
    entry.progress += item.progress.percent;
    if (item.schedule.late && item.project.status !== "COMPLETED") entry.atRisk += 1;
    for (const assignment of item.project.assignments) entry.people.add(assignment.internId);
    leadMap.set(lead.id, entry);
  }
  const leadLoad = [...leadMap.values()]
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      projects: entry.projects,
      people: entry.people.size,
      progress: Math.round(entry.progress / Math.max(1, entry.projects)),
      atRisk: entry.atRisk,
    }))
    .sort((a, b) => b.projects - a.projects);

  const canvasTracks = projectStats
    .slice()
    .sort((a, b) => {
      const rank = (tone: string) => (tone === "danger" ? 0 : tone === "warning" ? 1 : 2);
      return rank(a.schedule.tone) - rank(b.schedule.tone);
    })
    .slice(0, 8)
    .map(({ project }) => canvasTrackOf(project));

  const overdueProjects = projectStats.filter(
    (item) => item.schedule.late && item.project.status !== "COMPLETED",
  );

  const attendance = roster.map((intern) => summariseAttendance(intern.attendance));
  const missedCheckouts = attendance.reduce((sum, item) => sum + item.missedCheckouts, 0);
  const leaveDayTotal = attendance.reduce((sum, item) => sum + item.leave, 0);
  const onLeaveToday = roster.filter((intern) => {
    const record = intern.attendance.find((item) => item.date.getTime() === today.getTime());
    return record?.status === "LEAVE";
  }).length;

  return {
    roster,
    projects,
    projectStats,
    canvasTracks,
    activity: buildActivityGrid(
      roster.flatMap((intern) => intern.attendance),
      weekDays,
    ),
    weekDays,
    weekStart,
    today,
    teamHours,
    pipeline,
    openTasks,
    pendingLeave,
    pendingLeaveList: pendingLeaveRows.map((row) => ({
      id: row.id,
      internName: row.intern.user.name,
      startDate: row.startDate,
      endDate: row.endDate,
      days: leaveDays(row.startDate, row.endDate),
      reason: row.reason,
    })),
    checkedInToday,
    missedCheckouts,
    leaveDays: leaveDayTotal,
    onLeaveToday,
    delivered,
    statusCounts,
    taskCounts,
    activeInterns: roster.filter((intern) => intern.status === "ACTIVE").length,
    overdueProjects: overdueProjects.length,
    liveProjects: projects.filter((project) => project.status === "IN_PROGRESS").length,
    openTaskTotal: openTasks.length,
    blockedTasks: openTasks.filter((task) => task.status === "BLOCKED").length,
    leadCount,
    leadLoad,
  };
}
