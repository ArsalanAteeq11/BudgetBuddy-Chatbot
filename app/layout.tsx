import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "BudgetBuddy – Your Friendly Personal Budget Assistant",
  description: "An AI-powered personal budgeting chatbot with a built-in budget planner. Learn to budget, save money and reach your goals.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#047857", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
