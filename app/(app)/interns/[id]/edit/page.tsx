import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canWriteInternRecords } from "@/lib/rbac";
import { AccessDenied, PageHeader } from "@/components/ui";
import { InternForm } from "@/components/intern-form";
import { updateInternAction } from "@/app/actions/interns";

export const metadata: Metadata = { title: "Edit intern" };

const ERRORS: Record<string, string> = {
  missing: "Name and email are required.",
  email: "Another account already uses that email.",
  dates: "The completion date cannot be before the joining date.",
};

type Params = Promise<{ id: string }>;

export default async function EditInternPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { error } = await searchParams;

  if (!canWriteInternRecords(user)) {
    return <AccessDenied message="Only HR can edit intern records." />;
  }

  const intern = await db.internProfile.findUnique({ where: { id }, include: { user: true } });
  if (!intern) notFound();

  const mentors = await db.user.findMany({
    where: { role: { in: ["LEAD", "HR"] }, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title={`Edit ${intern.user.name}`}
        description="Changes apply immediately. Leave the password blank to keep the current one."
        actions={
          <Link href={`/interns/${intern.id}`} className="btn btn-ghost">
            Back to record
          </Link>
        }
      />

      {error && ERRORS[error] ? (
        <p className="form-error" role="alert">
          {ERRORS[error]}
        </p>
      ) : null}

      <InternForm
        action={updateInternAction}
        profile={intern}
        account={intern.user}
        mentors={mentors}
        submitLabel="Save changes"
      />
    </div>
  );
}
