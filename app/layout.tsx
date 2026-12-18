import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ChartForge — Paste Data, Get a Beautiful Chart",
  description: "Paste CSV, JSON or plain numbers and instantly get bar, line, area, pie and donut charts with stats and PNG/SVG export. Free, no sign-up, 100% client-side.",
  keywords: ["chart maker","csv to chart","graph generator","data visualization","pie chart maker"],
  openGraph: { title: "ChartForge — Paste Data, Get a Beautiful Chart", description: "CSV/JSON in, publication-ready chart out. Free and private.", type: "website" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="bg-slate-100 text-slate-900 antialiased">{children}</body></html>);
}
