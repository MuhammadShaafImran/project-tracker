import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";

// One geometric-humanist family across the workspace; weights cover display,
// body and tabular numerals without a second font request.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "Intern Platform",
    template: "%s · Intern Platform",
  },
  description:
    "One workspace for intern records, projects, attendance, leave and performance — replacing scattered Slack threads.",
  manifest: "/manifest.webmanifest",
  applicationName: "Intern Platform",
  appleWebApp: {
    capable: true,
    title: "Intern Platform",
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon.svg" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#F7F7F5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
