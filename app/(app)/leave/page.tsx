import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canDecideLeave, scopedInternIds, seesEverything } from "@/lib/rbac";
import { Avatar, Badge, Empty, PageHeader, SectionHead, Stat } from "@/components/ui";
import { cancelLeaveAction, decideLeaveAction, requestLeaveAction } from "@/app/actions/leave";
import { LEAVE_STATUS_LABEL, leaveStatusTone, type LeaveStatus } from "@/lib/constants";
import { formatDate, toDateInput } from "@/lib/format";

export const metadata: Metadata = { title: "Leave" };

const ERRORS: Record<string, string> = {
  missing: "Pick both dates and describe the reason.",
  dates: "The end date cannot be before the start date.",
};

export default async function LeavePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const isIntern = user.role === "INTERN";
  const scope = await scopedInternIds(user);

  const where: Prisma.LeaveRequestWhereInput = isIntern
    ? { internId: user.internProfile?.id ?? "none" }
    : scope === "all"
      ? {}
      : { internId: { in: scope } };

  const requests = await db.leaveRequest.findMany({
    where,
    include: {
      intern: { include: { user: { select: { name: true } } } },
      reviewer: { select: { name: true } },
    },
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
  });

  const pending = requests.filter((request) => request.status === "PENDING");
  const approvable: typeof pending = [];
  for (const request of pending) {
    if (await canDecideLeave(user, request.internId)) approvable.push(request);
  }

  const approved = requests.filter((request) => request.status === "APPROVED");
  const daysApproved = approved.reduce((sum, request) => sum + request.days, 0);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="People ops"
        title="Leave"
        description="Interns request leave; the project lead decides first and HR can always override. Approved leave is reflected in attendance automatically."
      />

      {error && ERRORS[error] ? (
        <p className="form-error" role="alert">
          {ERRORS[error]}
        </p>
      ) : null}

      <div className="grid-stats">
        <Stat label="Pending" value={pending.length} note="Awaiting a decision" />
        <Stat label="Approved" value={approved.length} note={isIntern ? "Your requests" : "In your scope"} />
        <Stat label="Approved days" value={daysApproved} />
        <Stat label="Total requests" value={requests.length} />
      </div>

      {isIntern ? (
        <section className="card">
          <SectionHead title="Request leave" description="Give at least a couple of days' notice where you can." />
          <form action={requestLeaveAction} className="form-grid">
            <div className="field">
              <label htmlFor="startDate">First day</label>
              <input id="startDate" className="input" type="date" name="startDate" required />
            </div>
            <div className="field">
              <label htmlFor="endDate">Last day</label>
              <input id="endDate" className="input" type="date" name="endDate" required />
            </div>
            <div className="field field-full">
              <label htmlFor="reason">Reason</label>
              <textarea id="reason" className="textarea" name="reason" required placeholder="Why do you need time off?" />
            </div>
            <div className="field field-full">
              <button type="submit" className="btn btn-primary" style={{ justifySelf: "start" }}>
                Submit request
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {!isIntern ? (
        <section>
          <SectionHead
            title="Awaiting decision"
            description={approvable.length === 0 ? "Nothing waiting on you." : `${approvable.length} request${approvable.length === 1 ? "" : "s"}.`}
          />
          {approvable.length === 0 ? (
            <Empty title="No pending requests in your scope" />
          ) : (
            <div className="stack-sm">
              {approvable.map((request) => (
                <div key={request.id} className="card" style={{ padding: 20 }}>
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
                      <Avatar name={request.intern.user.name} />
                      <div>
                        <p className="card-title">{request.intern.user.name}</p>
                        <p className="list-meta">
                          {formatDate(request.startDate)} – {formatDate(request.endDate)} · {request.days} day
                          {request.days === 1 ? "" : "s"}
                        </p>
                        <p className="text-sm text-body" style={{ marginTop: 8 }}>
                          {request.reason}
                        </p>
                      </div>
                    </div>
                    <Badge tone="warning">Pending</Badge>
                  </div>

                  <form action={decideLeaveAction} className="row" style={{ marginTop: 16, gap: 8 }}>
                    <input type="hidden" name="leaveId" value={request.id} />
                    <input
                      className="input"
                      name="reviewNote"
                      placeholder="Note (optional)"
                      style={{ flex: 1, minWidth: 180 }}
                      aria-label="Review note"
                    />
                    <button type="submit" name="decision" value="APPROVED" className="btn btn-primary btn-sm">
                      Approve
                    </button>
                    <button type="submit" name="decision" value="REJECTED" className="btn btn-danger btn-sm">
                      Reject
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section>
        <SectionHead
          title={isIntern ? "My requests" : "All requests"}
          description="Approved leave creates attendance records for every day in the range."
        />
        {requests.length === 0 ? (
          <Empty title="No leave requests yet" body={isIntern ? "Submit your first request above." : "Requests appear here as interns submit them."} />
        ) : (
          <div className="table-wrap">
            <div className="table-scroll">
              <table className="data">
                <thead>
                  <tr>
                    {!isIntern ? <th>Intern</th> : null}
                    <th>From</th>
                    <th>To</th>
                    <th>Days</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Reviewed by</th>
                    {isIntern ? <th /> : null}
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      {!isIntern ? (
                        <td>
                          <Link href={`/interns/${request.internId}`} className="cell-strong">
                            {request.intern.user.name}
                          </Link>
                        </td>
                      ) : null}
                      <td className="cell-num">{formatDate(request.startDate)}</td>
                      <td className="cell-num">{formatDate(request.endDate)}</td>
                      <td className="cell-num">{request.days}</td>
                      <td className="text-sm" style={{ maxWidth: 260, color: "var(--color-body)" }}>
                        {request.reason}
                        {request.reviewNote ? (
                          <div className="list-meta">Note: {request.reviewNote}</div>
                        ) : null}
                      </td>
                      <td>
                        <Badge tone={leaveStatusTone(request.status)}>
                          {LEAVE_STATUS_LABEL[request.status as LeaveStatus]}
                        </Badge>
                      </td>
                      <td className="text-sm">{request.reviewer?.name ?? "—"}</td>
                      {isIntern ? (
                        <td>
                          {request.status === "PENDING" ? (
                            <form action={cancelLeaveAction}>
                              <input type="hidden" name="leaveId" value={request.id} />
                              <button type="submit" className="btn btn-ghost btn-sm">
                                Cancel
                              </button>
                            </form>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {seesEverything(user) ? (
        <p className="hint">
          HR override: any HR user can decide any request, including their own teams&apos; leads.
        </p>
      ) : null}
    </div>
  );
}
