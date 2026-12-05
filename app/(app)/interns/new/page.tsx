import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canWriteInternRecords } from "@/lib/rbac";
import { PageHeader, AccessDenied } from "@/components/ui";
import { InternForm } from "@/components/intern-form";
import { createInternAction } from "@/app/actions/interns";

export const metadata: Metadata = { title: "Add intern" };

const ERRORS: Record<string, string> = {
  missing: "Name, email, a password of at least 8 characters and a joining date are required.",
  email: "An account already exists with that email.",
  dates: "The completion date cannot be before the joining date.",
};

export default async function NewInternPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;

  if (!canWriteInternRecords(user)) {
    return <AccessDenied message="Only HR can create intern accounts." />;
  }

  const mentors = await db.user.findMany({
    where: { role: { in: ["LEAD", "HR"] }, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title="Add an intern"
        description="Create the login and the intern record together. The intern can sign in immediately with the password you set."
        actions={
          <Link href="/interns" className="btn btn-ghost">
            Cancel
          </Link>
        }
      />

      {error && ERRORS[error] ? (
        <p className="form-error" role="alert">
          {ERRORS[error]}
        </p>
      ) : null}

      <InternForm action={createInternAction} mentors={mentors} submitLabel="Create intern" />
    </div>
  );
}
