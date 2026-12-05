import { requireUser } from "@/lib/auth";
import { unreadCount } from "@/lib/notify";
import { navSections } from "@/lib/nav";
import { Shell } from "@/components/shell";
import { initials } from "@/lib/format";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await unreadCount(user.id);

  return (
    <Shell
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        initials: initials(user.name),
      }}
      sections={navSections(user.role)}
      unread={unread}
    >
      {children}
    </Shell>
  );
}
