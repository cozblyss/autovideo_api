import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Employee X — Your AI Workforce. Built for Construction.",
  description:
    "Employee X finds construction projects before they go public — then handles the outreach, the networking, and the reputation building. Autonomously.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://employeex.ai",
  ),
  openGraph: {
    title: "Employee X — Your AI Workforce. Built for Construction.",
    description:
      "Find projects before they go public. Outreach, networking, and reputation — autonomous.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-white antialiased">{children}</body>
    </html>
  );
}
