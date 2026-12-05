import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { scopedInternIds } from "@/lib/rbac";
import { summariseAttendance } from "@/lib/data";
import { Badge, Empty, PageHeader, SectionHead, Stat } from "@/components/ui";
import { checkInAction, checkOutAction, correctAttendanceAction, markMissingAttendanceAction } from "@/app/actions/attendance";
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_LABEL,
  type AttendanceStatus,
} from "@/lib/constants";
import {
  addDays,
  formatDate,
  formatHours,
  formatTime,
  hoursBetween,
  parseDateInput,
  startOfDay,
  toDateInput,
} from "@/lib/format";

export const metadata: Metadata = { title: "Attendance" };

type SearchParams = Promise<{ from?: string; to?: string; intern?: string; status?: string }>;

export default async function AttendancePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = startOfDay(new Date());
  const isManager = user.role !== "INTERN";

  const from = parseDateInput(params.from) ?? addDays(today, -13);
  const to = parseDateInput(params.to) ?? today;

  if (!isManager) {
    return <InternAttendance internId={user.internProfile?.id ?? null} today={today} />;
  }

  const scope = await scopedInternIds(user);
  const where: Prisma.AttendanceRecordWhereInput = {
    date: { gte: from, lte: to },
  };
  if (scope !== "all") where.internId = { in: scope };
  if (params.intern) {
    // Never widen the scope through a query parameter.
    where.internId = scope === "all" || scope.includes(params.intern) ? params.intern : { in: [] };
  }
  if (params.status && ATTENDANCE_STATUSES.includes(params.status as AttendanceStatus)) {
    where.status = params.status;
  }

  const [records, interns] = await Promise.all([
    db.attendanceRecord.findMany({
      where,
      include: { intern: { include: { user: { select: { name: true } } } } },
      orderBy: [{ date: "desc" }],
      take: 300,
    }),
    db.internProfile.findMany({
      where: { status: "ACTIVE", ...(scope === "all" ? {} : { id: { in: scope } }) },
      include: { user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const totals = summariseAttendance(records);
  const missingCheckouts = records.filter((record) => record.missedCheckout || (record.checkIn && !record.checkOut));
  // The CEO is read-only; only HR and project leads may correct a record.
  const canCorrect = user.role === "HR" || user.role === "LEAD";

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title="Attendance"
        description="Check-in and check-out drive the hours. Missed check-outs are flagged for HR or the project lead to correct."
      />

      <div className="grid-stats">
        <Stat label="Records in range" value={records.length} note={`${formatDate(from)} – ${formatDate(to)}`} />
        <Stat label="Hours logged" value={totals.hours.toFixed(1)} />
        <Stat label="Days on leave" value={totals.leave} />
        <Stat label="Missed check-outs" value={missingCheckouts.length} note="Needs correction" />
      </div>

      <form className="filter-bar" action="/attendance">
        <label className="label" htmlFor="from" style={{ fontWeight: 400 }}>
          From
        </label>
        <input id="from" className="input" type="date" name="from" defaultValue={toDateInput(from)} />
        <label className="label" htmlFor="to" style={{ fontWeight: 400 }}>
          To
        </label>
        <input id="to" className="input" type="date" name="to" defaultValue={toDateInput(to)} />
        <select className="select" name="intern" defaultValue={params.intern ?? ""} aria-label="Filter by intern">
          <option value="">All interns</option>
          {interns.map((intern) => (
            <option key={intern.id} value={intern.id}>
              {intern.user.name}
            </option>
          ))}
        </select>
        <select className="select" name="status" defaultValue={params.status ?? ""} aria-label="Filter by status">
          <option value="">Any status</option>
          {ATTENDANCE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ATTENDANCE_STATUS_LABEL[status]}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-outline btn-sm">
          Apply
        </button>
        <Link href="/attendance" className="btn btn-ghost btn-sm">
          Reset
        </Link>
      </form>

      {user.role === "HR" ? (
        <form action={markMissingAttendanceAction} className="row" style={{ gap: 8 }}>
          <select className="select" name="internId" defaultValue="" aria-label="Mark an intern absent today" style={{ width: 240 }}>
            <option value="">Mark absent today…</option>
            {interns.map((intern) => (
              <option key={intern.id} value={intern.id}>
                {intern.user.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-outline btn-sm">
            Mark absent
          </button>
        </form>
      ) : null}

      <section>
        <SectionHead title="Records" description={`${records.length} record${records.length === 1 ? "" : "s"} in the selected range.`} />
        {records.length === 0 ? (
          <Empty title="No attendance in this range" body="Widen the dates or clear the filters." />
        ) : (
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Intern</th>
                    <th>Status</th>
                    <th>In</th>
                    <th>Out</th>
                    <th>Hours</th>
                    <th>Flags</th>
                    <th>Correct</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => {
                    const hours =
                      record.checkIn && record.checkOut
                        ? hoursBetween(record.checkIn, record.checkOut).toFixed(1)
                        : "—";
                    const flagged = record.missedCheckout || (record.checkIn && !record.checkOut);
                    return (
                      <tr key={record.id}>
                        <td className="cell-num">{formatDate(record.date)}</td>
                        <td>
                          <Link href={`/interns/${record.internId}`} className="cell-strong">
                            {record.intern.user.name}
                          </Link>
                        </td>
                        <td>
                          <Badge
                            tone={
                              record.status === "PRESENT" ? "success" : record.status === "LEAVE" ? "warning" : "danger"
                            }
                          >
                            {ATTENDANCE_STATUS_LABEL[record.status as AttendanceStatus]}
                          </Badge>
                        </td>
                        <td className="cell-num">{formatTime(record.checkIn)}</td>
                        <td className="cell-num">{formatTime(record.checkOut)}</td>
                        <td className="cell-num">{hours === "—" ? "—" : `${hours} h`}</td>
                        <td>
                          {flagged ? <Badge tone="warning">Missed check-out</Badge> : <span className="list-meta">—</span>}
                        </td>
                        <td>
                          {canCorrect ? (
                          <details>
                            <summary className="text-xs" style={{ cursor: "pointer", color: "var(--color-primary-link)" }}>
                              Edit
                            </summary>
                            <form action={correctAttendanceAction} className="stack-xs" style={{ marginTop: 10, minWidth: 200 }}>
                              <input type="hidden" name="recordId" value={record.id} />
                              <select className="select" name="status" defaultValue={record.status} aria-label="Attendance status">
                                {ATTENDANCE_STATUSES.map((status) => (
                                  <option key={status} value={status}>
                                    {ATTENDANCE_STATUS_LABEL[status]}
                                  </option>
                                ))}
                              </select>
                              <input
                                className="input"
                                type="time"
                                name="checkIn"
                                defaultValue={record.checkIn ? record.checkIn.toISOString().slice(11, 16) : ""}
                                aria-label="Check in"
                              />
                              <input
                                className="input"
                                type="time"
                                name="checkOut"
                                defaultValue={record.checkOut ? record.checkOut.toISOString().slice(11, 16) : ""}
                                aria-label="Check out"
                              />
                              <input className="input" name="note" placeholder="Note" defaultValue={record.note ?? ""} />
                              <button type="submit" className="btn btn-outline btn-sm">
                                Save
                              </button>
                            </form>
                          </details>
                          ) : (
                            <span className="list-meta">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

async function InternAttendance({ internId, today }: { internId: string | null; today: Date }) {
  if (!internId) {
    return <Empty title="No intern record linked" body="Ask HR to link your profile." />;
  }

  const records = await db.attendanceRecord.findMany({
    where: { internId, date: { gte: addDays(today, -30) } },
    orderBy: { date: "desc" },
  });

  const todayRecord = records.find((record) => record.date.getTime() === today.getTime());
  const totals = summariseAttendance(records);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title="My attendance"
        description="Check in when you start and check out when you finish. Hours are calculated from the pair."
      />

      <div className="muted-panel" style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", alignItems: "center" }}>
        <div>
          <p className="eyebrow">Today · {formatDate(today)}</p>
          <p style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.3px", margin: "6px 0 2px" }}>
            {todayRecord?.checkIn ? `In at ${formatTime(todayRecord.checkIn)}` : "Not checked in"}
            {todayRecord?.checkOut ? ` · out at ${formatTime(todayRecord.checkOut)}` : ""}
          </p>
          <p className="text-sm text-body" style={{ margin: 0 }}>
            {todayRecord?.checkIn && !todayRecord.checkOut
              ? "Remember to check out before you leave."
              : todayRecord?.checkOut
                ? `${hoursBetween(todayRecord.checkIn!, todayRecord.checkOut).toFixed(1)} hours today.`
                : "Check-in needs a connection."}
          </p>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          {!todayRecord?.checkIn ? (
            <form action={checkInAction}>
              <button type="submit" className="btn btn-primary">
                Check in
              </button>
            </form>
          ) : !todayRecord.checkOut ? (
            <form action={checkOutAction}>
              <button type="submit" className="btn btn-primary">
                Check out
              </button>
            </form>
          ) : (
            <Badge tone="success">Day complete</Badge>
          )}
          <Link href="/leave" className="btn btn-outline">
            Request leave
          </Link>
        </div>
      </div>

      <div className="grid-stats">
        <Stat label="Days present" value={totals.present} note="Last 30 days" />
        <Stat label="Hours" value={formatHours(totals.hours * 60)} note="From check-in/out" />
        <Stat label="Leave days" value={totals.leave} />
        <Stat label="Missed check-outs" value={totals.missedCheckouts} note="Flagged for correction" />
      </div>

      <section>
        <SectionHead title="History" description="Last 30 days." />
        <div className="table-wrap">
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th>In</th>
                  <th>Out</th>
                  <th>Hours</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td className="cell-num">{formatDate(record.date)}</td>
                    <td>
                      <Badge
                        tone={record.status === "PRESENT" ? "success" : record.status === "LEAVE" ? "warning" : "danger"}
                      >
                        {ATTENDANCE_STATUS_LABEL[record.status as AttendanceStatus]}
                      </Badge>
                    </td>
                    <td className="cell-num">{formatTime(record.checkIn)}</td>
                    <td className="cell-num">{formatTime(record.checkOut)}</td>
                    <td className="cell-num">
                      {record.checkIn && record.checkOut
                        ? `${hoursBetween(record.checkIn, record.checkOut).toFixed(1)} h`
                        : "—"}
                    </td>
                    <td className="text-sm" style={{ color: "var(--color-body)" }}>
                      {record.missedCheckout ? "Missed check-out" : record.note ?? "—"}
                    </td>
                  </tr>
                ))}
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-sm text-body">
                      No records yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
