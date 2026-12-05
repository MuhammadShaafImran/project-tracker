import { daysBetween, startOfDay } from "@/lib/format";

export type TaskLike = {
  id: string;
  title: string;
  status: string;
  dueDate: Date | null;
  milestoneId: string | null;
};

export type MilestoneLike = {
  id: string;
  title: string;
  dueDate: Date | null;
  position: number;
  status: string;
  tasks: TaskLike[];
};

export type MilestoneProgress = {
  id: string;
  title: string;
  dueDate: Date | null;
  status: string;
  total: number;
  done: number;
  percent: number;
};

export type Progress = {
  percent: number;
  totalTasks: number;
  doneTasks: number;
  inProgressTasks: number;
  blockedTasks: number;
  milestones: MilestoneProgress[];
};

/**
 * Progress is derived, never entered by hand:
 * - each milestone is the share of its tasks that are Done
 * - the project is the mean of milestones that have tasks
 * - a project without milestone tasks falls back to overall task completion
 */
export function computeProgress(milestones: MilestoneLike[], tasks: TaskLike[]): Progress {
  const allTasks = tasks.length > 0 ? tasks : milestones.flatMap((m) => m.tasks);

  const milestoneProgress: MilestoneProgress[] = milestones
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((milestone) => {
      const total = milestone.tasks.length;
      const done = milestone.tasks.filter((task) => task.status === "DONE").length;
      return {
        id: milestone.id,
        title: milestone.title,
        dueDate: milestone.dueDate,
        status: milestone.status,
        total,
        done,
        percent: total === 0 ? 0 : Math.round((done / total) * 100),
      };
    });

  const measured = milestoneProgress.filter((milestone) => milestone.total > 0);
  const percent =
    measured.length > 0
      ? Math.round(measured.reduce((sum, milestone) => sum + milestone.percent, 0) / measured.length)
      : allTasks.length > 0
        ? Math.round((allTasks.filter((task) => task.status === "DONE").length / allTasks.length) * 100)
        : 0;

  return {
    percent,
    totalTasks: allTasks.length,
    doneTasks: allTasks.filter((task) => task.status === "DONE").length,
    inProgressTasks: allTasks.filter((task) => task.status === "IN_PROGRESS").length,
    blockedTasks: allTasks.filter((task) => task.status === "BLOCKED").length,
    milestones: milestoneProgress,
  };
}

export type ScheduleTone = "success" | "warning" | "danger" | "neutral" | "info";

export type Schedule = {
  label: string;
  detail: string;
  tone: ScheduleTone;
  daysRemaining: number;
  late: boolean;
};

/** Expected vs. actual dates, in the language the dashboard uses. */
export function projectSchedule(
  project: { status: string; expectedEndDate: Date; actualEndDate: Date | null },
  now: Date = new Date(),
): Schedule {
  const expected = startOfDay(project.expectedEndDate);
  const today = startOfDay(now);
  const daysRemaining = daysBetween(today, expected);

  if (project.status === "COMPLETED") {
    const finished = project.actualEndDate ? startOfDay(project.actualEndDate) : null;
    if (!finished) return { label: "Completed", detail: "No completion date recorded", tone: "success", daysRemaining, late: false };
    const drift = daysBetween(expected, finished);
    if (drift > 0) {
      return {
        label: "Completed late",
        detail: `${drift} day${drift === 1 ? "" : "s"} after the expected date`,
        tone: "warning",
        daysRemaining: drift,
        late: true,
      };
    }
    return {
      label: "Completed on time",
      detail: drift === 0 ? "On the expected date" : `${Math.abs(drift)} day${Math.abs(drift) === 1 ? "" : "s"} early`,
      tone: "success",
      daysRemaining: drift,
      late: false,
    };
  }

  if (project.status === "ON_HOLD") {
    return { label: "On hold", detail: `Expected ${Math.abs(daysRemaining)} days ${daysRemaining < 0 ? "ago" : "from now"}`, tone: "warning", daysRemaining, late: daysRemaining < 0 };
  }

  if (daysRemaining < 0) {
    return {
      label: "Overdue",
      detail: `${Math.abs(daysRemaining)} day${Math.abs(daysRemaining) === 1 ? "" : "s"} past the expected date`,
      tone: "danger",
      daysRemaining,
      late: true,
    };
  }

  if (daysRemaining <= 14) {
    return {
      label: "Due soon",
      detail: `${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining`,
      tone: "warning",
      daysRemaining,
      late: false,
    };
  }

  return { label: "On track", detail: `${daysRemaining} days remaining`, tone: "success", daysRemaining, late: false };
}

export type NextStep = {
  kind: "task" | "milestone";
  id: string;
  title: string;
  dueDate: Date | null;
  status: string;
  projectId: string;
  projectTitle: string;
};

/** The pipeline: unfinished tasks and milestones ordered by due date. */
export function nextSteps(
  project: { id: string; title: string; milestones: MilestoneLike[] },
  limit = 5,
): NextStep[] {
  const items: NextStep[] = [];

  for (const milestone of project.milestones) {
    const open = milestone.tasks.filter((task) => task.status !== "DONE");
    for (const task of open) {
      items.push({
        kind: "task",
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        status: task.status,
        projectId: project.id,
        projectTitle: project.title,
      });
    }
    if (open.length > 0 && milestone.dueDate) {
      items.push({
        kind: "milestone",
        id: milestone.id,
        title: milestone.title,
        dueDate: milestone.dueDate,
        status: milestone.status,
        projectId: project.id,
        projectTitle: project.title,
      });
    }
  }

  return items
    .sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.getTime() - b.dueDate.getTime();
    })
    .slice(0, limit);
}
