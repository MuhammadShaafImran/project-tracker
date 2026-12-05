import { db } from "@/lib/db";
import type { NotificationType } from "@/lib/constants";

type NotifyInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href?: string;
};

/**
 * One-way notifications. Every notification is stored in-app; Slack and email
 * are best-effort side channels configured through environment variables.
 */
export async function notify(input: NotifyInput): Promise<void> {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const duplicate = await db.notification.findFirst({
    where: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      createdAt: { gte: startOfToday },
    },
    select: { id: true },
  });
  if (duplicate) return;

  await db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
    },
  });

  await dispatchExternal(input);
}

async function dispatchExternal(input: NotifyInput): Promise<void> {
  const text = `*${input.title}*\n${input.body}`;
  const slack = process.env.SLACK_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFICATION_EMAIL_FROM;

  const jobs: Promise<unknown>[] = [];

  if (slack) {
    jobs.push(
      fetch(slack, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      }).catch(() => undefined),
    );
  }

  if (resendKey && from) {
    const account = await db.user.findUnique({
      where: { id: input.userId },
      select: { email: true },
    });
    if (account?.email) {
      jobs.push(
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: account.email,
            subject: input.title,
            text: input.body,
          }),
        }).catch(() => undefined),
      );
    }
  }

  if (jobs.length === 0) return;

  await Promise.allSettled(jobs);
  await db.notification.updateMany({
    where: { userId: input.userId, type: input.type, title: input.title, channelSent: false },
    data: { channelSent: true },
  });
}

export async function unreadCount(userId: string): Promise<number> {
  return db.notification.count({ where: { userId, readAt: null } });
}
