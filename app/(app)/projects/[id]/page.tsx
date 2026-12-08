import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditProject, canViewProject, scopedInternIds, seesEverything } from "@/lib/rbac";
import { computeProgress, nextSteps, projectSchedule } from "@/lib/progress";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { Avatar, Badge, Empty, KeyValue, PageHeader, ProgressRow, SectionHead } from "@/components/ui";
import { Icon } from "@/components/icons";
import {
  addMilestoneAction,
  addTaskAction,
  assignInternAction,
  deleteMilestoneAction,
  deleteTaskAction,
  setTaskStatusAction,
  unassignInternAction,
  updateTaskAction,
} from "@/app/actions/projects";
import {
  PROJECT_NATURE_LABEL,
  PROJECT_STATUS_LABEL,
  PROJECT_TYPE_LABEL,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  taskStatusTone,
  type ProjectNature,
  type ProjectStatus,
  type ProjectType,
  type TaskStatus,
} from "@/lib/constants";
import { formatDate, toDateInput } from "@/lib/format";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const project = await db.project.findUnique({ where: { id }, select: { title: true } });
  return { title: project?.title ?? "Project" };
}

export default async function ProjectDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await requireUser();

  const project = await db.project.findUnique({
    where: { id },
    include: {
      lead: { select: { id: true, name: true } },
      assignments: { include: { intern: { include: { user: { select: { name: true } } } } } },
      milestones: {
        include: {
          tasks: {
            include: { assignee: { include: { user: { select: { name: true } } } } },
            orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
          },
        },
        orderBy: { position: "asc" },
      },
      tasks: true,
    },
  });

  if (!project) notFound();

  const teamIds = project.assignments.map((assignment) => assignment.internId);
  const canSee = canViewProject(user, project, teamIds);
  if (!canSee) {
    return (
      <div className="card" style={{ maxWidth: 520 }}>
        <p className="eyebrow">Restricted</p>
        <h1 className="section-title" style={{ marginTop: 8 }}>
          This project is outside your scope
        </h1>
        <p className="text-sm text-body" style={{ marginTop: 8 }}>
          Interns only see projects they are assigned to; leads see their own projects read-only.
        </p>
      </div>
    );
  }

  const editable = canEditProject(user, project);
  const progress = computeProgress(project.milestones, project.tasks);
  const schedule = projectSchedule(project);
  const pipeline = nextSteps(project, 6);

  const scope = await scopedInternIds(user);
  const candidates = await db.internProfile.findMany({
    where: {
      status: "ACTIVE",
      id: { notIn: teamIds.length > 0 ? teamIds : ["none"] },
      ...(seesEverything(user) || scope === "all" ? {} : { id: { in: scope } }),
    },
    include: { user: { select: { name: true } } },
    orderBy: { joiningDate: "desc" },
  });

  const assigneeOptions = project.assignments.map((assignment) => ({
    value: assignment.internId,
    label: assignment.intern.user.name,
  }));

  return (
    <div className="stack">
      <PageHeader
        eyebrow={`${PROJECT_NATURE_LABEL[project.nature as ProjectNature]} · ${PROJECT_TYPE_LABEL[project.type as ProjectType]}`}
        title={project.title}
        description={project.description ?? "No description yet."}
        actions={
          <>
            <Link href="/projects" className="btn btn-ghost">
              All projects
            </Link>
            {editable ? (
              <Link href={`/projects/${project.id}/edit`} className="btn btn-primary">
                <Icon name="edit" size={15} /> Edit project
              </Link>
            ) : null}
          </>
        }
      />

      <div className="card">
        <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <div>
            <p className="eyebrow">Status</p>
            <div className="row" style={{ marginTop: 8 }}>
              <Badge tone={project.status === "COMPLETED" ? "success" : project.status === "ON_HOLD" ? "warning" : "info"}>
                {PROJECT_STATUS_LABEL[project.status as ProjectStatus]}
              </Badge>
              <Badge tone={schedule.tone}>{schedule.label}</Badge>
            </div>
            <p className="list-meta" style={{ marginTop: 6 }}>
              {schedule.detail}
            </p>
          </div>
          <KeyValue label="Lead">{project.lead.name}</KeyValue>
          <KeyValue label="Started">{formatDate(project.startDate)}</KeyValue>
          <KeyValue label="Expected">{formatDate(project.expectedEndDate)}</KeyValue>
          <KeyValue label="Actual completion">
            {project.actualEndDate ? formatDate(project.actualEndDate) : "—"}
          </KeyValue>
          <div>
            <p className="eyebrow">Progress</p>
            <div style={{ marginTop: 12 }}>
              <ProgressRow value={progress.percent} tone={schedule.tone === "danger" ? "danger" : undefined} />
            </div>
            <p className="list-meta" style={{ marginTop: 6 }}>
              {progress.doneTasks}/{progress.totalTasks} tasks · {progress.blockedTasks} blocked
            </p>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <section>
          <SectionHead
            title="Milestones and tasks"
            description="Progress is calculated from completed tasks; milestone status follows its tasks."
          />

          <div className="stack-sm">
            {project.milestones.length === 0 ? (
              <Empty
                title="No milestones yet"
                body={editable ? "Add the first milestone below to start planning." : "The project lead has not planned milestones yet."}
              />
            ) : (
              project.milestones.map((milestone) => {
                const milestoneTasks = milestone.tasks;
                const done = milestoneTasks.filter((task) => task.status === "DONE").length;
                const pct = milestoneTasks.length > 0 ? (done / milestoneTasks.length) * 100 : 0;

                return (
                  <div key={milestone.id} className="card" style={{ padding: 20 }}>
                    <div className="row-between" style={{ alignItems: "flex-start" }}>
                      <div style={{ minWidth: 0 }}>
                        <div className="row" style={{ gap: 8 }}>
                          <p className="card-title">{milestone.title}</p>
                          <Badge tone={taskStatusTone(milestone.status)}>
                            {TASK_STATUS_LABEL[milestone.status as TaskStatus] ?? milestone.status}
                          </Badge>
                        </div>
                        <p className="list-meta" style={{ marginTop: 4 }}>
                          Due {formatDate(milestone.dueDate)} · {done}/{milestoneTasks.length} tasks
                        </p>
                      </div>
                      {editable ? (
                        <form action={deleteMilestoneAction}>
                          <input type="hidden" name="projectId" value={project.id} />
                          <input type="hidden" name="milestoneId" value={milestone.id} />
                          <button type="submit" className="btn btn-ghost btn-sm" aria-label={`Delete ${milestone.title}`} title="Delete milestone">
                            <Icon name="trash" size={14} />
                          </button>
                        </form>
                      ) : null}
                    </div>

                    <div style={{ marginTop: 14 }}>
                      <ProgressRow value={pct} tone={pct === 100 ? "success" : undefined} />
                    </div>

                    <div className="list" style={{ marginTop: 8 }}>
                      {milestoneTasks.length === 0 ? (
                        <p className="list-meta" style={{ padding: "10px 0" }}>
                          No tasks in this milestone yet.
                        </p>
                      ) : (
                        milestoneTasks.map((task) => {
                          const isMine = user.internProfile?.id === task.assigneeId;
                          const canUpdate = editable || isMine;
                          const overdue = task.status !== "DONE" && task.dueDate && task.dueDate < new Date();

                          return (
                            <div key={task.id} className="list-row" style={{ alignItems: "flex-start" }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <p className="list-title" style={{ margin: 0 }}>
                                  {task.title}
                                </p>
                                {task.description ? (
                                  <p className="list-meta" style={{ marginTop: 2 }}>
                                    {task.description}
                                  </p>
                                ) : null}
                                <p className="list-meta" style={{ marginTop: 4 }}>
                                  {task.assignee?.user.name ?? "Unassigned"} · due{" "}
                                  <span style={{ color: overdue ? "#b4432f" : undefined }}>{formatDate(task.dueDate)}</span>
                                </p>

                                {editable ? (
                                  <details style={{ marginTop: 6 }}>
                                    <summary className="text-xs" style={{ cursor: "pointer", color: "var(--color-muted)" }}>
                                      Edit details
                                    </summary>
                                    <form action={updateTaskAction} className="form-grid" style={{ marginTop: 10, gap: 10 }}>
                                      <input type="hidden" name="taskId" value={task.id} />
                                      <div className="field field-full">
                                        <label>Title</label>
                                        <input className="input" name="title" defaultValue={task.title} />
                                      </div>
                                      <div className="field">
                                        <label>Assignee</label>
                                        <select className="select" name="assigneeId" defaultValue={task.assigneeId ?? ""}>
                                          <option value="">Unassigned</option>
                                          {assigneeOptions.map((option) => (
                                            <option key={option.value} value={option.value}>
                                              {option.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="field">
                                        <label>Due date</label>
                                        <input className="input" type="date" name="dueDate" defaultValue={toDateInput(task.dueDate)} />
                                      </div>
                                      <div className="field field-full">
                                        <label>Description</label>
                                        <textarea className="textarea" name="description" defaultValue={task.description ?? ""} />
                                      </div>
                                      <input type="hidden" name="status" value={task.status} />
                                      <div className="field field-full">
                                        <button type="submit" className="btn btn-outline btn-sm" style={{ justifySelf: "start" }}>
                                          Save task
                                        </button>
                                      </div>
                                    </form>
                                  </details>
                                ) : null}
                              </div>

                              <div className="row" style={{ gap: 6, flex: "0 0 auto" }}>
                                {canUpdate ? (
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

                                {editable ? (
                                  <form action={deleteTaskAction}>
                                    <input type="hidden" name="taskId" value={task.id} />
                                    <button type="submit" className="btn btn-ghost btn-sm" aria-label={`Delete ${task.title}`} title="Delete task">
                                      <Icon name="trash" size={14} />
                                    </button>
                                  </form>
                                ) : null}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {editable ? (
                      <form action={addTaskAction} className="row" style={{ marginTop: 14, gap: 8 }}>
                        <input type="hidden" name="projectId" value={project.id} />
                        <input type="hidden" name="milestoneId" value={milestone.id} />
                        <input
                          className="input"
                          name="title"
                          placeholder="Add a task…"
                          required
                          style={{ flex: 1, minWidth: 160 }}
                          aria-label="New task title"
                        />
                        <select className="select" name="assigneeId" defaultValue="" aria-label="Assignee" style={{ width: 150 }}>
                          <option value="">Unassigned</option>
                          {assigneeOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <input className="input" type="date" name="dueDate" aria-label="Due date" style={{ width: 150 }} />
                        <button type="submit" className="btn btn-outline btn-sm">
                          Add
                        </button>
                      </form>
                    ) : null}
                  </div>
                );
              })
            )}

            {editable ? (
              <details className="card" style={{ padding: 20 }}>
                <summary style={{ cursor: "pointer", fontWeight: 500 }}>Add a milestone</summary>
                <form action={addMilestoneAction} className="form-grid" style={{ marginTop: 16 }}>
                  <input type="hidden" name="projectId" value={project.id} />
                  <div className="field">
                    <label htmlFor="milestone-title">Title</label>
                    <input id="milestone-title" className="input" name="title" required placeholder="e.g. Beta launch" />
                  </div>
                  <div className="field">
                    <label htmlFor="milestone-due">Due date</label>
                    <input id="milestone-due" className="input" type="date" name="dueDate" />
                  </div>
                  <div className="field field-full">
                    <label htmlFor="milestone-description">Description</label>
                    <textarea id="milestone-description" className="textarea" name="description" />
                  </div>
                  <div className="field field-full">
                    <button type="submit" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }}>
                      Add milestone
                    </button>
                  </div>
                </form>
              </details>
            ) : null}
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="row-between">
              <p className="eyebrow">Team</p>
              <span className="list-meta">{project.assignments.length} assigned</span>
            </div>
            <div className="list" style={{ marginTop: 8 }}>
              {project.assignments.length === 0 ? (
                <p className="text-sm text-body" style={{ padding: "10px 0" }}>
                  No interns assigned.
                </p>
              ) : (
                project.assignments.map((assignment) => (
                  <div key={assignment.id} className="list-row">
                    <Avatar name={assignment.intern.user.name} />
                    <Link href={`/interns/${assignment.internId}`} style={{ flex: 1, minWidth: 0 }}>
                      <span className="list-title" style={{ display: "block" }}>
                        {assignment.intern.user.name}
                      </span>
                      <span className="list-meta">{assignment.intern.university ?? "Intern"}</span>
                    </Link>
                    {editable ? (
                      <form action={unassignInternAction}>
                        <input type="hidden" name="projectId" value={project.id} />
                        <input type="hidden" name="internId" value={assignment.internId} />
                        <button type="submit" className="btn btn-ghost btn-sm" aria-label={`Remove ${assignment.intern.user.name}`}>
                          <Icon name="close" size={14} />
                        </button>
                      </form>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {editable && candidates.length > 0 ? (
              <form action={assignInternAction} className="row" style={{ marginTop: 14, gap: 8 }}>
                <input type="hidden" name="projectId" value={project.id} />
                <select className="select" name="internId" defaultValue="" aria-label="Assign an intern" style={{ flex: 1 }}>
                  <option value="">Assign an intern…</option>
                  {candidates.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.user.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn btn-outline btn-sm">
                  Assign
                </button>
              </form>
            ) : null}
          </section>

          <section className="card">
            <p className="eyebrow">Next steps</p>
            <div className="list" style={{ marginTop: 6 }}>
              {pipeline.length === 0 ? (
                <p className="text-sm text-body" style={{ padding: "10px 0" }}>
                  Nothing queued. Every task is done or undated.
                </p>
              ) : (
                pipeline.map((step) => (
                  <div key={`${step.kind}-${step.id}`} className="list-row">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="list-title" style={{ display: "block" }}>
                        {step.title}
                      </span>
                      <span className="list-meta">
                        {step.kind === "task" ? "Task" : "Milestone"} · {formatDate(step.dueDate)}
                      </span>
                    </span>
                    <Badge tone={taskStatusTone(step.status)}>
                      {TASK_STATUS_LABEL[step.status as TaskStatus] ?? "Planned"}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card">
            <p className="eyebrow">Milestone status</p>
            <div className="stack-sm" style={{ marginTop: 12 }}>
              {progress.milestones.length === 0 ? (
                <p className="text-sm text-body">No milestones to report.</p>
              ) : (
                progress.milestones.map((milestone) => (
                  <div key={milestone.id}>
                    <div className="row-between" style={{ gap: 8 }}>
                      <span className="text-sm" style={{ fontWeight: 500 }}>
                        {milestone.title}
                      </span>
                      <span className="list-meta">{milestone.percent}%</span>
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <ProgressRow value={milestone.percent} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
