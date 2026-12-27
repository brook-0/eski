import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Eski — Verify payments. Instantly.",
  description:
    "Verify Ethiopian bank and mobile payment receipts using a screenshot, transaction reference or receipt link.",
  applicationName: "Eski",
  openGraph: {
    title: "Eski — Verify payments. Instantly.",
    description: "Verify Ethiopian bank and mobile payment receipts at the source.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-white text-slate-900" style={{ fontFamily: "var(--font-geist-sans), Arial, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
