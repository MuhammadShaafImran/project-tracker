"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canEditProject, canManageProjects } from "@/lib/rbac";
import { oneOf, optionalText, text } from "@/lib/form";
import { parseDateInput } from "@/lib/format";
import { PROJECT_NATURES, PROJECT_STATUSES, PROJECT_TYPES, TASK_STATUSES } from "@/lib/constants";

function refresh(projectId?: string) {
  for (const path of ["/dashboard", "/projects", "/tasks", "/reports"]) revalidatePath(path);
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

async function projectForEdit(projectId: string) {
  const user = await requireUser();
  const project = await db.project.findUnique({ where: { id: projectId }, select: { id: true, leadId: true, status: true } });
  if (!project) throw new Error("Project not found.");
  if (!canEditProject(user, project)) throw new Error("You cannot edit this project.");
  return { user, project };
}

export async function createProjectAction(formData: FormData) {
  const user = await requireUser();
  if (!canManageProjects(user)) throw new Error("Only HR and project leads can create projects.");

  const title = text(formData, "title");
  const startDate = parseDateInput(text(formData, "startDate"));
  const expectedEndDate = parseDateInput(text(formData, "expectedEndDate"));
  if (!title || !startDate || !expectedEndDate) redirect("/projects/new?error=missing");
  if (expectedEndDate < startDate) redirect("/projects/new?error=dates");

  const leadId = user.role === "HR" ? text(formData, "leadId") || user.id : user.id;

  const project = await db.project.create({
    data: {
      title,
      description: optionalText(formData, "description"),
      nature: oneOf(formData, "nature", PROJECT_NATURES, "DEVELOPMENT"),
      type: oneOf(formData, "type", PROJECT_TYPES, "INDEPENDENT"),
      leadId,
      startDate,
      expectedEndDate,
      status: oneOf(formData, "status", PROJECT_STATUSES, "NOT_STARTED"),
    },
  });

  const internIds = formData.getAll("internIds").map(String).filter(Boolean);
  for (const internId of internIds) {
    await db.projectAssignment.create({ data: { projectId: project.id, internId } }).catch(() => undefined);
  }

  refresh(project.id);
  redirect(`/projects/${project.id}`);
}

export async function updateProjectAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  const { project } = await projectForEdit(projectId);

  const startDate = parseDateInput(text(formData, "startDate"));
  const expectedEndDate = parseDateInput(text(formData, "expectedEndDate"));
  const status = oneOf(formData, "status", PROJECT_STATUSES, "NOT_STARTED");
  if (!startDate || !expectedEndDate) redirect(`/projects/${projectId}?error=dates`);

  const actualEndDate = status === "COMPLETED" ? parseDateInput(text(formData, "actualEndDate")) ?? new Date() : null;

  await db.project.update({
    where: { id: project.id },
    data: {
      title: text(formData, "title"),
      description: optionalText(formData, "description"),
      nature: oneOf(formData, "nature", PROJECT_NATURES, "DEVELOPMENT"),
      type: oneOf(formData, "type", PROJECT_TYPES, "INDEPENDENT"),
      startDate,
      expectedEndDate,
      actualEndDate,
      status,
    },
  });

  refresh(projectId);
}

export async function assignInternAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  await projectForEdit(projectId);
  const internId = text(formData, "internId");
  if (!internId) return;

  await db.projectAssignment
    .create({ data: { projectId, internId } })
    .catch(() => undefined);

  refresh(projectId);
}

export async function unassignInternAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  await projectForEdit(projectId);
  const internId = text(formData, "internId");

  // Keep the task history: unassigned interns lose their task ownership, not the tasks.
  await db.task.updateMany({ where: { projectId, assigneeId: internId }, data: { assigneeId: null } });
  await db.projectAssignment
    .delete({ where: { projectId_internId: { projectId, internId } } })
    .catch(() => undefined);

  refresh(projectId);
}

export async function addMilestoneAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  await projectForEdit(projectId);

  const title = text(formData, "title");
  if (!title) return;

  const count = await db.milestone.count({ where: { projectId } });
  await db.milestone.create({
    data: {
      projectId,
      title,
      description: optionalText(formData, "description"),
      dueDate: parseDateInput(text(formData, "dueDate")),
      position: count,
    },
  });

  refresh(projectId);
}

export async function updateMilestoneAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  await projectForEdit(projectId);
  const milestoneId = text(formData, "milestoneId");

  await db.milestone.update({
    where: { id: milestoneId },
    data: {
      title: text(formData, "title"),
      description: optionalText(formData, "description"),
      dueDate: parseDateInput(text(formData, "dueDate")),
      status: oneOf(formData, "status", TASK_STATUSES, "TODO"),
    },
  });

  refresh(projectId);
}

export async function deleteMilestoneAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  await projectForEdit(projectId);
  await db.milestone.delete({ where: { id: text(formData, "milestoneId") } }).catch(() => undefined);
  refresh(projectId);
}

export async function addTaskAction(formData: FormData) {
  const projectId = text(formData, "projectId");
  await projectForEdit(projectId);

  const title = text(formData, "title");
  if (!title) return;

  const milestoneId = optionalText(formData, "milestoneId");
  await db.task.create({
    data: {
      projectId,
      milestoneId,
      title,
      description: optionalText(formData, "description"),
      assigneeId: optionalText(formData, "assigneeId"),
      dueDate: parseDateInput(text(formData, "dueDate")),
      status: oneOf(formData, "status", TASK_STATUSES, "TODO"),
    },
  });

  await syncProjectStatus(projectId);
  refresh(projectId);
}

export async function updateTaskAction(formData: FormData) {
  const user = await requireUser();
  const taskId = text(formData, "taskId");
  const task = await db.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { id: true, leadId: true } } },
  });
  if (!task) throw new Error("Task not found.");

  const isProjectLead = user.role === "LEAD" && task.project.leadId === user.id;
  const isAssignee = Boolean(user.internProfile && user.internProfile.id === task.assigneeId);
  if (!(user.role === "HR" || isProjectLead || isAssignee)) {
    throw new Error("You cannot edit this task.");
  }

  const status = oneOf(formData, "status", TASK_STATUSES, "TODO");
  const isDone = status === "DONE";

  await db.task.update({
    where: { id: taskId },
    data: {
      ...(user.role === "INTERN"
        ? { status, completedAt: isDone ? new Date() : null }
        : {
            title: text(formData, "title") || task.title,
            description: optionalText(formData, "description"),
            assigneeId: optionalText(formData, "assigneeId"),
            dueDate: parseDateInput(text(formData, "dueDate")),
            status,
            completedAt: isDone ? new Date() : null,
            milestoneId: optionalText(formData, "milestoneId"),
          }),
    },
  });

  if (task.milestoneId) await syncMilestoneStatus(task.milestoneId);
  await syncProjectStatus(task.project.id);
  refresh(task.project.id);
}

export async function setTaskStatusAction(formData: FormData) {
  const user = await requireUser();
  const taskId = text(formData, "taskId");
  const status = oneOf(formData, "status", TASK_STATUSES, "TODO");

  const task = await db.task.findUnique({
    where: { id: taskId },
    include: { project: { select: { id: true, leadId: true } } },
  });
  if (!task) throw new Error("Task not found.");

  const isProjectLead = user.role === "LEAD" && task.project.leadId === user.id;
  const isAssignee = Boolean(user.internProfile && user.internProfile.id === task.assigneeId);
  if (!(user.role === "HR" || isProjectLead || isAssignee)) {
    throw new Error("You cannot update this task.");
  }

  await db.task.update({
    where: { id: taskId },
    data: { status, completedAt: status === "DONE" ? new Date() : null },
  });

  if (task.milestoneId) await syncMilestoneStatus(task.milestoneId);
  await syncProjectStatus(task.project.id);
  refresh(task.project.id);
}

export async function deleteTaskAction(formData: FormData) {
  const taskId = text(formData, "taskId");
  const task = await db.task.findUnique({ where: { id: taskId }, include: { project: { select: { id: true } } } });
  if (!task) return;
  await projectForEdit(task.project.id);

  await db.task.delete({ where: { id: taskId } });
  if (task.milestoneId) await syncMilestoneStatus(task.milestoneId);
  refresh(task.project.id);
}

async function syncMilestoneStatus(milestoneId: string) {
  const tasks = await db.task.findMany({ where: { milestoneId }, select: { status: true } });
  if (tasks.length === 0) return;
  const done = tasks.every((task) => task.status === "DONE");
  const started = tasks.some((task) => task.status !== "TODO");
  await db.milestone.update({
    where: { id: milestoneId },
    data: { status: done ? "DONE" : started ? "IN_PROGRESS" : "TODO" },
  });
}

async function syncProjectStatus(projectId: string) {
  const project = await db.project.findUnique({ where: { id: projectId }, select: { status: true } });
  if (!project) return;
  if (project.status === "NOT_STARTED") {
    const started = await db.task.count({ where: { projectId, status: { not: "TODO" } } });
    if (started > 0) {
      await db.project.update({ where: { id: projectId }, data: { status: "IN_PROGRESS" } });
    }
  }
}
