import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Empty, PageHeader, SectionHead } from "@/components/ui";
import { Icon } from "@/components/icons";
import { markAllReadAction, markNotificationReadAction, runScanAction } from "@/app/actions/notifications";
import { NOTIFICATION_LABEL, type NotificationType } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Notifications" };

const TONES: Record<string, string> = {
  TASK_OVERDUE: "danger",
  PROJECT_OVERDUE: "danger",
  TASK_DUE_SOON: "warning",
  ATTENDANCE_MISSING: "warning",
  INTERNSHIP_ENDING: "info",
  LEAVE_SUBMITTED: "info",
  LEAVE_DECIDED: "success",
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const user = await requireUser();
  const { filter } = await searchParams;
  const unreadOnly = filter === "unread";

  const [notifications, unread] = await Promise.all([
    db.notification.findMany({
      where: { userId: user.id, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Overview"
        title="Notifications"
        description="One-way reminders for due tasks, overdue projects, internships ending soon and attendance gaps."
        actions={
          <>
            {unread > 0 ? (
              <form action={markAllReadAction}>
                <button type="submit" className="btn btn-outline btn-sm">
                  Mark all read
                </button>
              </form>
            ) : null}
            {user.role === "HR" ? (
              <form action={runScanAction}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Icon name="sparkle" size={14} /> Run reminder scan
                </button>
              </form>
            ) : null}
          </>
        }
      />

      <div className="row-between">
        <div className="segmented">
          <Link href="/notifications" data-active={!unreadOnly}>
            All
          </Link>
          <Link href="/notifications?filter=unread" data-active={unreadOnly}>
            Unread {unread > 0 ? `(${unread})` : ""}
          </Link>
        </div>
        <span className="list-meta">{notifications.length} shown</span>
      </div>

      <section>
        <SectionHead
          title={unreadOnly ? "Unread" : "Everything"}
          description="Slack and email delivery is attempted when those channels are configured."
        />
        {notifications.length === 0 ? (
          <Empty
            title={unreadOnly ? "You're all caught up" : "No notifications yet"}
            body={
              user.role === "HR"
                ? "Run the reminder scan to generate today's alerts."
                : "Reminders arrive here as due dates approach."
            }
          />
        ) : (
          <div className="stack-sm">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className="card"
                style={{
                  padding: "16px 20px",
                  background: notification.readAt ? "#FFFFFF" : "#faf7ff",
                  borderColor: notification.readAt ? "var(--ink-10)" : "rgba(91,77,245,0.24)",
                }}
              >
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      {!notification.readAt ? (
                        <span
                          aria-label="Unread"
                          style={{ width: 7, height: 7, borderRadius: 9999, background: "#6b5cff", flex: "0 0 7px" }}
                        />
                      ) : null}
                      <Badge tone={TONES[notification.type] ?? "neutral"}>
                        {NOTIFICATION_LABEL[notification.type as NotificationType] ?? notification.type}
                      </Badge>
                      <span className="list-meta">{formatDateTime(notification.createdAt)}</span>
                    </div>
                    <p className="card-title" style={{ marginTop: 8 }}>
                      {notification.title}
                    </p>
                    <p className="text-sm text-body" style={{ marginTop: 2 }}>
                      {notification.body}
                    </p>
                  </div>
                  {!notification.readAt ? (
                    <form action={markNotificationReadAction}>
                      <input type="hidden" name="notificationId" value={notification.id} />
                      <button type="submit" className="btn btn-ghost btn-sm">
                        Mark read
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="hint">
        Scheduled delivery: point a daily cron job at <code>POST /api/cron/notifications</code> with the
        <code> CRON_SECRET</code> bearer token.
      </p>
    </div>
  );
}
