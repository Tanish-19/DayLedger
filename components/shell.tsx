import Link from "next/link";
import { LayoutDashboard, List, CalendarDays, ChartNoAxesCombined, Target, ArrowDownLeft, FileText, Settings, ShieldCheck, Clock3, ChevronRight } from "lucide-react";
import { Brand } from "./brand";
import { ExpenseDialog } from "./expense-form";
import { NavigationStatus } from "./navigation-status";
import type { Category, Template } from "@/lib/model";

export const sections = [
  { key: "", label: "Overview", mobile: "Home", Icon: LayoutDashboard },
  { key: "expenses", label: "Transactions", mobile: "History", Icon: List },
  { key: "calendar", label: "Calendar", mobile: "Calendar", Icon: CalendarDays },
  { key: "analytics", label: "Analytics", mobile: "Analytics", Icon: ChartNoAxesCombined },
  { key: "budget", label: "Budgets", Icon: Target },
  { key: "income", label: "Money received", Icon: ArrowDownLeft },
  { key: "reports", label: "Reports", Icon: FileText },
  { key: "settings", label: "Settings", mobile: "More", Icon: Settings },
] as const;
export type Section = (typeof sections)[number]["key"];

export function Shell({ section, viewer, name, categories, templates, children }: {
  section: Section; viewer: boolean; name: string; categories: Category[]; templates: Template[]; children: React.ReactNode;
}) {
  const base = viewer ? "/view" : "/admin";
  function links(mobile = false) {
    return sections.filter(item => !mobile || "mobile" in item).map(item =>
      <Link className={section === item.key ? "nav-link active" : "nav-link"} prefetch={false} aria-current={section === item.key ? "page" : undefined} href={item.key ? base + "/" + item.key : base} key={item.label}>
        <item.Icon size={19} strokeWidth={1.8} /><span>{mobile && "mobile" in item ? item.mobile : item.label}</span><NavigationStatus />
      </Link>);
  }
  return <div className="workspace">
    <a className="skip-link" href="#main">Skip to content</a>
    <aside className="sidebar">
      <Link href={base} aria-label="DayLedger home"><Brand /></Link>
      <div className="sidebar-body"><span className="nav-caption">WORKSPACE</span><nav aria-label="Main navigation">{links()}</nav></div>
      <Link href={base + "/settings"} className="identity" prefetch={false}><span className="avatar">{viewer ? <ShieldCheck size={19} /> : (name.trim()[0] || "A").toUpperCase()}</span><span><strong>{viewer ? "Family access" : name || "My account"}</strong><small>{viewer ? "Read-only viewer" : "Personal ledger"}</small></span><ChevronRight size={15} /></Link>
    </aside>
    <div className="workspace-body">
      <header className="topbar">
        <Link className="mobile-brand" href={base}><Brand /></Link>
        <span className="breadcrumb">Workspace <ChevronRight size={15} /> <strong>{sections.find(item => item.key === section)?.label}</strong></span>
        <div className="topbar-right">{viewer && <span className="view-label"><ShieldCheck size={16}/> Read only</span>}<span className="timezone"><Clock3 size={15} /> IST</span>
        {!viewer && <span className="desktop-add"><ExpenseDialog categories={categories} templates={templates} /></span>}</div>
      </header>
      <main id="main" className="main-content">{children}</main>
    </div>
    {!viewer && <ExpenseDialog categories={categories} templates={templates} floating />}
    <nav className="mobile-nav" aria-label="Mobile navigation">{links(true)}</nav>
  </div>;
}
