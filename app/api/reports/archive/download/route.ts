import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canViewIntern } from "@/lib/rbac";
import { readArchivedReport, storageConfigured } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!storageConfigured()) {
    return NextResponse.json({ error: "Object storage is not configured" }, { status: 503 });
  }

  const key = new URL(request.url).searchParams.get("key") ?? "";
  const internId = key.split("/")[1];
  if (!internId || !(await canViewIntern(user, internId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const file = await readArchivedReport(key);
  if (!file) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
