import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "Neo Organic Marketing",
  description: "AI органичен маркетинг и автоматично публикуване на видеа по график.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bg" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#07090c] font-sans text-zinc-200">{children}</body>
    </html>
  );
}
