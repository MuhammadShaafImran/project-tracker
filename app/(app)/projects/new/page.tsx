import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManageProjects, scopedInternIds, seesEverything } from "@/lib/rbac";
import { AccessDenied, PageHeader } from "@/components/ui";
import { ProjectForm } from "@/components/project-form";
import { createProjectAction } from "@/app/actions/projects";

export const metadata: Metadata = { title: "New project" };

const ERRORS: Record<string, string> = {
  missing: "A title, start date and expected completion date are required.",
  dates: "The expected completion date cannot be before the start date.",
};

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  if (!canManageProjects(user)) {
    return <AccessDenied message="Only HR and project leads can create projects." />;
  }

  const leads = await db.user.findMany({
    where: { role: "LEAD", isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const scope = await scopedInternIds(user);
  const interns = await db.internProfile.findMany({
    where: {
      status: "ACTIVE",
      ...(seesEverything(user) || scope === "all" ? {} : { id: { in: scope } }),
    },
    include: { user: { select: { name: true } } },
    orderBy: { joiningDate: "desc" },
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Project repository"
        title="New project"
        description="Set the frame — nature, type and dates. Milestones and tasks come next."
        actions={
          <Link href="/projects" className="btn btn-ghost">
            Cancel
          </Link>
        }
      />

      {error && ERRORS[error] ? (
        <p className="form-error" role="alert">
          {ERRORS[error]}
        </p>
      ) : null}

      <ProjectForm
        action={createProjectAction}
        leads={leads.map((lead) => ({ id: lead.id, label: lead.name }))}
        interns={interns.map((intern) => ({ id: intern.id, label: `${intern.user.name} · ${intern.university ?? "Intern"}` }))}
        submitLabel="Create project"
        showLeadSelect={user.role === "HR"}
      />
    </div>
  );
}
