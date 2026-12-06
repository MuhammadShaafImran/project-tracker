import type { Metadata } from "next";
import { LogoMark } from "@/components/icons";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: "linear-gradient(160deg, #f8f5ff 0%, #fdf1f8 100%)",
      }}
    >
      <div className="card" style={{ maxWidth: 420, textAlign: "center" }}>
        <div className="row" style={{ justifyContent: "center", marginBottom: 16 }}>
          <span className="brand-mark">
            <LogoMark size={18} />
          </span>
        </div>
        <h1 className="section-title">You&apos;re offline</h1>
        <p className="text-sm text-body" style={{ marginTop: 8 }}>
          Attendance check-in needs a connection. Your last visited pages are not stored on this
          device, so reopen the app once you&apos;re back online.
        </p>
      </div>
    </div>
  );
}
