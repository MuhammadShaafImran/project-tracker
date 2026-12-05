import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { projectBoard } from "@/lib/data";
import { canManageProjects } from "@/lib/rbac";
import { computeProgress, projectSchedule } from "@/lib/progress";
import { Avatar, Badge, Empty, PageHeader, ProgressRow } from "@/components/ui";
import { Icon } from "@/components/icons";
import {
  PROJECT_NATURES,
  PROJECT_NATURE_LABEL,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  PROJECT_TYPES,
  PROJECT_TYPE_LABEL,
  type ProjectNature,
  type ProjectStatus,
  type ProjectType,
} from "@/lib/constants";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Projects" };

type SearchParams = Promise<{ status?: string; nature?: string; type?: string }>;

export default async function ProjectsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;

  const projects = await projectBoard(user);
  const filtered = projects.filter((project) => {
    if (params.status && project.status !== params.status) return false;
    if (params.nature && project.nature !== params.nature) return false;
    if (params.type && project.type !== params.type) return false;
    return true;
  });

  const groups = PROJECT_STATUSES.map((status) => ({
    status,
    projects: filtered.filter((project) => project.status === status),
  })).filter((group) => group.projects.length > 0);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Project repository"
        title="Projects"
        description="Research and development work across the programme, with automatic progress from tasks and milestones."
        actions={
          canManageProjects(user) ? (
            <Link href="/projects/new" className="btn btn-primary">
              <Icon name="plus" size={15} /> New project
            </Link>
          ) : null
        }
      />

      <form className="filter-bar" action="/projects">
        <select className="select" name="status" defaultValue={params.status ?? ""} aria-label="Filter by status">
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((value) => (
            <option key={value} value={value}>
              {PROJECT_STATUS_LABEL[value]}
            </option>
          ))}
        </select>
        <select className="select" name="nature" defaultValue={params.nature ?? ""} aria-label="Filter by nature">
          <option value="">Any nature</option>
          {PROJECT_NATURES.map((value) => (
            <option key={value} value={value}>
              {PROJECT_NATURE_LABEL[value]}
            </option>
          ))}
        </select>
        <select className="select" name="type" defaultValue={params.type ?? ""} aria-label="Filter by type">
          <option value="">Any type</option>
          {PROJECT_TYPES.map((value) => (
            <option key={value} value={value}>
              {PROJECT_TYPE_LABEL[value]}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-outline btn-sm">
          Apply
        </button>
        {params.status || params.nature || params.type ? (
          <Link href="/projects" className="btn btn-ghost btn-sm">
            Clear
          </Link>
        ) : null}
        <span className="list-meta" style={{ marginLeft: "auto" }}>
          {filtered.length} project{filtered.length === 1 ? "" : "s"}
        </span>
      </form>

      {filtered.length === 0 ? (
        <Empty
          title="No projects match this view"
          body={canManageProjects(user) ? "Create a project to start tracking milestones and tasks." : "No projects are assigned to you yet."}
          action={
            canManageProjects(user) ? (
              <Link href="/projects/new" className="btn btn-primary btn-sm">
                New project
              </Link>
            ) : null
          }
        />
      ) : (
        groups.map((group) => (
          <section key={group.status}>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ fontSize: 18 }}>
                {PROJECT_STATUS_LABEL[group.status as ProjectStatus]}
              </h2>
              <span className="list-meta">{group.projects.length}</span>
            </div>
            <div className="grid-cards">
              {group.projects.map((project) => {
                const progress = computeProgress(project.milestones, project.tasks);
                const schedule = projectSchedule(project);
                return (
                  <Link key={project.id} href={`/projects/${project.id}`} className="card-link">
                    <div className="row-between" style={{ alignItems: "flex-start", gap: 12 }}>
                      <div style={{ minWidth: 0 }}>
                        <p className="card-title">{project.title}</p>
                        <p className="list-meta" style={{ marginTop: 4 }}>
                          Lead {project.lead.name}
                        </p>
                      </div>
                      <Badge tone={schedule.tone}>{schedule.label}</Badge>
                    </div>

                    <div className="row" style={{ gap: 6, marginTop: 12 }}>
                      <Badge tone={project.nature === "RESEARCH" ? "lavender" : "amber"}>
                        {PROJECT_NATURE_LABEL[project.nature as ProjectNature]}
                      </Badge>
                      <Badge tone="neutral">{PROJECT_TYPE_LABEL[project.type as ProjectType]}</Badge>
                    </div>

                    <p className="text-sm text-body" style={{ margin: "12px 0 0", minHeight: 40 }}>
                      {project.description
                        ? project.description.length > 110
                          ? `${project.description.slice(0, 110)}…`
                          : project.description
                        : "No description yet."}
                    </p>

                    <div style={{ marginTop: 14 }}>
                      <ProgressRow value={progress.percent} tone={schedule.tone === "danger" ? "danger" : undefined} />
                      <p className="list-meta" style={{ marginTop: 8 }}>
                        {progress.doneTasks}/{progress.totalTasks} tasks · {formatDate(project.expectedEndDate)}
                      </p>
                    </div>

                    <div className="row" style={{ marginTop: 14, gap: 6 }}>
                      {project.assignments.slice(0, 4).map((assignment) => (
                        <span key={assignment.id} title={assignment.intern.user.name}>
                          <Avatar name={assignment.intern.user.name} />
                        </span>
                      ))}
                      {project.assignments.length === 0 ? (
                        <span className="list-meta">No interns assigned</span>
                      ) : null}
                      {project.assignments.length > 4 ? (
                        <span className="list-meta">+{project.assignments.length - 4}</span>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
