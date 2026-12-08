import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { scopedInternIds } from "@/lib/rbac";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { Badge, Empty, PageHeader, SectionHead, Stat } from "@/components/ui";
import { setTaskStatusAction } from "@/app/actions/projects";
import {
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  taskStatusTone,
  type TaskStatus,
} from "@/lib/constants";
import { formatDate, startOfDay } from "@/lib/format";

export const metadata: Metadata = { title: "Tasks" };

type SearchParams = Promise<{ status?: string; project?: string }>;

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = startOfDay(new Date());

  const where: Prisma.TaskWhereInput = {};
  if (user.role === "INTERN") {
    where.assigneeId = user.internProfile?.id ?? "none";
  } else if (user.role === "LEAD") {
    where.project = { leadId: user.id };
  }

  if (params.status && TASK_STATUSES.includes(params.status as TaskStatus)) {
    where.status = params.status;
  }
  if (params.project) where.projectId = params.project;

  const [tasks, projects] = await Promise.all([
    db.task.findMany({
      where,
      include: {
        project: { select: { id: true, title: true, leadId: true } },
        milestone: { select: { title: true } },
        assignee: { include: { user: { select: { name: true } } } },
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    }),
    db.project.findMany({
      where: user.role === "LEAD" ? { leadId: user.id } : {},
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
  ]);

  const open = tasks.filter((task) => task.status !== "DONE");
  const overdue = open.filter((task) => task.dueDate && task.dueDate < today);
  const blocked = tasks.filter((task) => task.status === "BLOCKED");
  const done = tasks.filter((task) => task.status === "DONE");

  const groups = TASK_STATUSES.map((status) => ({
    status,
    items: tasks.filter((task) => task.status === status),
  })).filter((group) => group.items.length > 0);

  const canUpdate = (task: { project: { leadId: string }; assigneeId: string | null }) =>
    user.role === "HR" ||
    (user.role === "LEAD" && task.project.leadId === user.id) ||
    (user.internProfile && user.internProfile.id === task.assigneeId);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Work tracking"
        title={user.role === "INTERN" ? "My tasks" : "Tasks"}
        description={
          user.role === "INTERN"
            ? "Everything assigned to you across your projects. Status changes roll up to project progress automatically."
            : "All tasks across the projects in your scope, with due dates and blockers."
        }
      />

      <div className="grid-stats">
        <Stat label="Open" value={open.length} note={`${overdue.length} overdue`} />
        <Stat label="Blocked" value={blocked.length} note="Needs a decision" />
        <Stat label="Done" value={done.length} note={`${tasks.length} total`} />
      </div>

      <form className="filter-bar" action="/tasks">
        <select className="select" name="status" defaultValue={params.status ?? ""} aria-label="Filter by status">
          <option value="">All statuses</option>
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TASK_STATUS_LABEL[status]}
            </option>
          ))}
        </select>
        {user.role !== "INTERN" ? (
          <select className="select" name="project" defaultValue={params.project ?? ""} aria-label="Filter by project">
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        ) : null}
        <button type="submit" className="btn btn-outline btn-sm">
          Apply
        </button>
        {params.status || params.project ? (
          <Link href="/tasks" className="btn btn-ghost btn-sm">
            Clear
          </Link>
        ) : null}
      </form>

      {tasks.length === 0 ? (
        <Empty
          title="No tasks here"
          body={
            user.role === "INTERN"
              ? "When your project lead assigns work, it will appear here."
              : "No tasks match this filter yet."
          }
        />
      ) : (
        groups.map((group) => (
          <section key={group.status}>
            <SectionHead
              title={
                <span className="row" style={{ gap: 10 }}>
                  {TASK_STATUS_LABEL[group.status as TaskStatus]}
                  <Badge tone={taskStatusTone(group.status)}>{group.items.length}</Badge>
                </span>
              }
            />
            <div className="stack-sm">
              {group.items.map((task) => {
                const late = task.status !== "DONE" && task.dueDate && task.dueDate < today;
                return (
                  <div key={task.id} className="card" style={{ padding: "16px 20px" }}>
                    <div className="row-between" style={{ alignItems: "flex-start" }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <p className="card-title" style={{ marginBottom: 2 }}>
                          {task.title}
                        </p>
                        <p className="list-meta">
                          <Link href={`/projects/${task.project.id}`} className="link">
                            {task.project.title}
                          </Link>
                          {task.milestone ? ` · ${task.milestone.title}` : ""} ·{" "}
                          {task.assignee?.user.name ?? "Unassigned"} · due{" "}
                          <span style={{ color: late ? "#b4432f" : undefined }}>{formatDate(task.dueDate)}</span>
                        </p>
                        {task.description ? (
                          <p className="text-sm text-body" style={{ marginTop: 8 }}>
                            {task.description}
                          </p>
                        ) : null}
                      </div>
                      {canUpdate(task) ? (
                        <form action={setTaskStatusAction}>
                          <input type="hidden" name="taskId" value={task.id} />
                          <AutoSubmitSelect
                            name="status"
                            defaultValue={task.status}
                            label={`Status for ${task.title}`}
                            values={TASK_STATUSES.map((status) => ({
                              value: status,
                              label: TASK_STATUS_LABEL[status],
                            }))}
                          />
                        </form>
                      ) : (
                        <Badge tone={taskStatusTone(task.status)}>
                          {TASK_STATUS_LABEL[task.status as TaskStatus]}
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
