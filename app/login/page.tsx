import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { LogoMark } from "@/components/icons";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="row" style={{ gap: 10 }}>
          <span className="brand-mark">
            <LogoMark size={18} />
          </span>
          <span className="brand-text">
            <span className="brand-name">Teams</span>
            <span className="brand-sub">People &amp; project workspace</span>
          </span>
        </div>

        <div>
          <p className="eyebrow">Intern &amp; project management</p>
          <h1 className="hero-title" style={{ marginTop: 18, maxWidth: 520 }}>
            Every intern, project and hour in one calm workspace.
          </h1>
          <p className="lede" style={{ marginTop: 22, maxWidth: 460 }}>
            Records, milestones, attendance, leave and performance live in one place — so HR, leads and
            interns stop reconstructing the week from Slack threads.
          </p>
          <div className="row" style={{ marginTop: 32, gap: 8 }}>
            <span className="chip">Master view</span>
            <span className="chip">Automatic progress</span>
            <span className="chip">Completion reports</span>
          </div>
        </div>

        <p className="text-sm" style={{ color: "rgba(255,255,255,0.62)", maxWidth: 420 }}>
          Accounts are created by HR. There is no self-signup; ask your programme administrator for
          credentials.
        </p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          {/* The aside carries the brand on wide screens; phones need it inline. */}
          <div className="auth-brand">
            <span className="brand-mark">
              <LogoMark size={18} />
            </span>
            <span className="brand-text">
              <span className="brand-name">Teams</span>
              <span className="brand-sub">People &amp; project workspace</span>
            </span>
          </div>
          <h2 className="page-title" style={{ fontSize: 28, letterSpacing: "-1px" }}>
            Sign in
          </h2>
          <p className="text-sm text-body" style={{ marginTop: 8, marginBottom: 24 }}>
            Use the email and password HR set up for you.
          </p>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
