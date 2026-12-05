import Link from "next/link";
import type { ReactNode } from "react";
import { initials } from "@/lib/format";

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "lavender" | "amber";

export function Badge({ tone = "neutral", children }: { tone?: Tone | string; children: ReactNode }) {
  const safe = ["neutral", "info", "success", "warning", "danger", "lavender", "amber"].includes(tone)
    ? tone
    : "neutral";
  return <span className={`badge badge-${safe}`}>{children}</span>;
}

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  return <span className={size === "lg" ? "avatar avatar-lg" : "avatar"}>{initials(name)}</span>;
}

export function ProgressBar({ value, tone }: { value: number; tone?: "success" | "danger" | "warning" }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="progress" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-bar" data-tone={tone} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function ProgressRow({ value, tone }: { value: number; tone?: "success" | "danger" | "warning" }) {
  return (
    <div className="progress-row">
      <ProgressBar value={value} tone={tone} />
      <span className="progress-label">{Math.round(value)}%</span>
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  href,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
}) {
  const content = (
    <>
      <p className="eyebrow">{label}</p>
      <p className="metric" style={{ margin: "8px 0 0" }}>
        {value}
      </p>
      {note ? (
        <p className="text-sm" style={{ margin: "6px 0 0", color: "var(--color-body)" }}>
          {note}
        </p>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className="card-link" style={{ padding: 20 }}>
        {content}
      </Link>
    );
  }
  return <div className="card" style={{ padding: 20 }}>{content}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div style={{ minWidth: 0 }}>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="page-title" style={{ marginTop: eyebrow ? 8 : 0 }}>
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-body" style={{ marginTop: 8, maxWidth: 620 }}>
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  );
}

export function SectionHead({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        <h2 className="section-title">{title}</h2>
        {description ? (
          <p className="text-sm text-body" style={{ margin: "4px 0 0" }}>
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <p className="card-title">{title}</p>
      {body ? (
        <p className="text-sm text-body" style={{ margin: "6px auto 0", maxWidth: 420 }}>
          {body}
        </p>
      ) : null}
      {action ? <div style={{ marginTop: 16 }}>{action}</div> : null}
    </div>
  );
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs" style={{ color: "var(--color-muted)", margin: 0 }}>
        {label}
      </p>
      <p style={{ margin: "2px 0 0", fontSize: 14, fontWeight: 500, lineHeight: "20px" }}>{children}</p>
    </div>
  );
}

export function AccessDenied({ message }: { message?: string }) {
  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <p className="eyebrow">Restricted</p>
      <h1 className="section-title" style={{ marginTop: 8 }}>
        You don&apos;t have access to this view
      </h1>
      <p className="text-sm text-body" style={{ marginTop: 8 }}>
        {message ?? "Your role does not include this record. Ask HR if you believe this is a mistake."}
      </p>
    </div>
  );
}
