import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"] });

const SITE = process.env.APP_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "NEO Social Pro",
  applicationName: "NEO Social Pro",
  appleWebApp: { title: "NEO Social Pro" },
  openGraph: { siteName: "NEO Social Pro", type: "website", locale: "bg_BG" },
  description: "AI органичен маркетинг: постовете във Facebook и Instagram излизат сами, по график, и стигат до нови последователи и клиенти.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bg" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-white font-sans text-ink">{children}</body>
    </html>
  );
}
