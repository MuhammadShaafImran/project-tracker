import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canViewIntern } from "@/lib/rbac";
import { completionReportData } from "@/lib/reports";
import { buildCompletionReport } from "@/lib/pdf";
import { archiveReportPdf } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!(await canViewIntern(user, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const data = await completionReportData(id);
  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pdf = await buildCompletionReport({
    name: data.intern.user.name,
    email: data.intern.user.email,
    status: data.intern.status,
    joiningDate: data.intern.joiningDate,
    completionDate: data.intern.completionDate,
    hoursPerWeek: data.intern.hoursPerWeek,
    engagement: data.intern.engagement,
    university: data.intern.university,
    degree: data.intern.degree,
    skills: data.intern.skills,
    mentor: data.intern.mentor?.name ?? null,
    projects: data.projects.map((project) => ({
      title: project.title,
      status: project.status,
      progress: project.progress,
      role: project.lead,
      completed: project.completed,
    })),
    attendance: data.attendance,
    performance: data.performance,
  });

  const slug = data.intern.user.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const filename = `internship-completion-${slug || "report"}.pdf`;

  // Keep a copy in object storage so reports survive independently of the app.
  await archiveReportPdf(id, filename, pdf);

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
