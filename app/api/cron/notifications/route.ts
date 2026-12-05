import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runNotificationScan } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorised(request: Request, secret: string | undefined): boolean {
  const header = request.headers.get("authorization");
  if (secret && header === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return Boolean(secret && url.searchParams.get("secret") === secret);
}

/**
 * Runs the reminder pass: due-soon and overdue tasks, overdue projects,
 * internships ending soon and missing attendance.
 *
 * Call from a scheduler with `Authorization: Bearer $CRON_SECRET`, or from an
 * HR session with the "Run scan" button on the Notifications page.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!authorised(request, secret)) {
    const user = await getCurrentUser();
    if (!user || user.role !== "HR") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await runNotificationScan();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
