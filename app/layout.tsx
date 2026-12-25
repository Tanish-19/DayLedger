import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Runtime } from "@/components/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "DayLedger", template: "%s · DayLedger" },
  description: "A personal ledger for everyday expenses, budgets and available funds.",
  robots: { index: false, follow: false, nocache: true },
  appleWebApp: { capable: true, title: "DayLedger", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F8FAFC" }, { media: "(prefers-color-scheme: dark)", color: "#0F172A" }],
};
const theme = "try{var t=localStorage.getItem('dayledger-theme');if(['light','dark','system'].includes(t))document.documentElement.dataset.theme=t}catch(e){}";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: theme }} /></head><body className={GeistSans.className}><Runtime />{children}</body></html>;
}
