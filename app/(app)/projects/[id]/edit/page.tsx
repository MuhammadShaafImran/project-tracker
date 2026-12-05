import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canEditProject } from "@/lib/rbac";
import { AccessDenied, PageHeader } from "@/components/ui";
import { ProjectForm } from "@/components/project-form";
import { updateProjectAction } from "@/app/actions/projects";

export const metadata: Metadata = { title: "Edit project" };

type Params = Promise<{ id: string }>;

export default async function EditProjectPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { error } = await searchParams;

  const project = await db.project.findUnique({ where: { id } });
  if (!project) notFound();

  if (!canEditProject(user, project)) {
    return <AccessDenied message="Only the project lead or HR can edit this project." />;
  }

  const leads = await db.user.findMany({
    where: { role: "LEAD", isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Project repository"
        title={`Edit ${project.title}`}
        description="Status changes feed the dashboard; setting Completed records the actual completion date."
        actions={
          <Link href={`/projects/${project.id}`} className="btn btn-ghost">
            Back to project
          </Link>
        }
      />

      {error === "dates" ? (
        <p className="form-error" role="alert">
          A start date and expected completion date are required.
        </p>
      ) : null}

      <ProjectForm
        action={updateProjectAction}
        project={project}
        leads={leads.map((lead) => ({ id: lead.id, label: lead.name }))}
        submitLabel="Save project"
        showLeadSelect={user.role === "HR"}
      />
    </div>
  );
}
