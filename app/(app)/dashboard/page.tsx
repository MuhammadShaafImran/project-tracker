import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { loadDashboardData } from "@/lib/dashboard-data";
import { CeoDashboard, HrDashboard, LeadDashboard } from "./views";
import { InternDashboard } from "./intern-view";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();

  if (user.role === "INTERN") {
    return <InternDashboard internId={user.internProfile?.id ?? null} />;
  }

  const data = await loadDashboardData(user);

  if (user.role === "CEO") return <CeoDashboard data={data} userName={user.name} />;
  if (user.role === "LEAD") return <LeadDashboard data={data} userName={user.name} />;
  return <HrDashboard data={data} userName={user.name} />;
}
