import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KernCRM",
  description: "CRM voor kozijnbedrijven",
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "KernCRM", statusBarStyle: "default" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}
