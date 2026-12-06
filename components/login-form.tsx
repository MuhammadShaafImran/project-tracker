"use client";

import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "@/app/actions/auth";
import { ROLE_LABEL, type Role } from "@/lib/constants";

const demoAccounts: { role: Role; email: string; name: string }[] = [
  { role: "HR", email: "hr@company.com", name: "Ayesha Rahman" },
  { role: "LEAD", email: "priya@company.com", name: "Priya Nair" },
  { role: "INTERN", email: "sara@company.com", name: "Sara Ahmed" },
  { role: "CEO", email: "ceo@company.com", name: "Daniel Okafor" },
];

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="stack-sm" style={{ gap: 20 }}>
      <form action={formAction} className="stack-sm">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="input"
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {state.error ? (
          <p className="form-error" role="alert">
            {state.error}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div>
        <div className="row" style={{ gap: 10, marginBottom: 10 }}>
          <span className="eyebrow">Demo accounts</span>
          <span style={{ flex: 1, height: 1, background: "var(--color-hairline)" }} />
        </div>
        <div className="stack-xs">
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              className="demo-account"
              onClick={() => {
                setEmail(account.email);
                setPassword("Passw0rd!");
              }}
            >
              <span>
                <span style={{ fontWeight: 500 }}>{account.name}</span>
                <span className="text-muted"> · {account.email}</span>
              </span>
              <span className="badge badge-neutral">{ROLE_LABEL[account.role]}</span>
            </button>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Each demo account uses the password <code>Passw0rd!</code>.
        </p>
      </div>
    </div>
  );
}
