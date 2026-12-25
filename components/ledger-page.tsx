import { notFound, redirect } from "next/navigation";
import { Clock3 } from "lucide-react";
import { adminAccess, service, viewerAccess } from "@/lib/access";
import { addDays, dayLabel, kolkataNow, monthEnd, monthStart } from "@/lib/dates";
import { configured } from "@/lib/env";
import { upcomingRecurrences } from "@/lib/finance";
import { checked, hasExpenseOn, loadLedger, loadTemplates, type LedgerPart } from "@/lib/ledger";
import { selectedMonth, selectedRange, type Query } from "@/lib/query";
import { Analytics } from "./analytics";
import { AuthPanel } from "./auth-panel";
import { Budgets, MoneyReceived } from "./budget-income";
import { Overview } from "./dashboard";
import { Calendar, History } from "./history";
import { Reminder } from "./reminder";
import { Reports } from "./reports";
import { SettingsPage } from "./settings";
import { Shell, sections, type Section } from "./shell";
import { ViewerGate } from "./viewer-gate";

const sectionParts: Record<Section, readonly LedgerPart[]> = {
  "": ["expenses", "income", "categories", "budgets", "recurring", "occurrences"],
  expenses: ["expenses", "categories", "receipts"],
  calendar: ["expenses", "categories", "receipts"],
  analytics: ["expenses", "categories", "budgets"],
  budget: ["expenses", "income", "categories", "budgets", "categoryBudgets", "recurring", "occurrences"],
  income: ["expenses", "income"],
  reports: ["expenses", "income", "categories", "budgets"],
  settings: ["expenses", "recurring", "occurrences"],
};

function expenseRangeFor(section: Section, query: Query, month: string, today: string) {
  switch (section) {
    case "calendar": return { from: monthStart(month), to: monthEnd(month) };
    case "expenses": return selectedRange(query, month);
    case "settings": return { from: today, to: addDays(today, 30) };
    default: return undefined;
  }
}

export async function LedgerPage({ segments, viewer, query }: {
  segments: string[]; viewer: boolean; query: Query;
}) {
  const found = sections.find(item => item.key === (segments[0] ?? ""));
  if (!found || segments.length > 1) notFound();
  const section = found.key;
  if (!configured()) redirect("/setup");
  const access = viewer ? await viewerAccess() : await adminAccess();
  if (!access) {
    if (!viewer) redirect("/login");
    if (section) redirect("/view");
    return <AuthPanel title="Family viewing access"><ViewerGate granted={false} /></AuthPanel>;
  }
  const { db, owner } = access;
  const today = kolkataNow().date;
  const month = selectedMonth(query, today);
  const expenseRange = expenseRangeFor(section, query, month, today);
  const parts: readonly LedgerPart[] = viewer
    ? (section === "settings" ? [] : sectionParts[section])
    : [...new Set<LedgerPart>(["categories", ...sectionParts[section]])];
  const [ledger, templates, privateLink] = await Promise.all([
    loadLedger(db, owner, { parts, expenseRange, reconcile: !viewer }),
    viewer ? [] : loadTemplates(db, owner),
    !viewer && section === "settings"
      ? service().from("viewer_tokens").select("created_at").eq("owner_id", owner).maybeSingle().then(result => Boolean(checked(result)))
      : false,
  ]);
  const reminder = !viewer && ledger.settings.reminder_time;
  const hasTodayExpense = reminder && expenseRange && (today < expenseRange.from || today > expenseRange.to)
    ? await hasExpenseOn(db, owner, today)
    : ledger.expenses.some(row => row.spent_on === today);
  const base = viewer ? "/view" : "/admin";
  const path = section ? base + "/" + section : base;
  const props = { ledger, viewer, path, month, today, query };
  const next = !viewer && section === "" ? upcomingRecurrences(ledger.recurring, ledger.occurrences, addDays(today, 1), addDays(today, 7), ledger.expenses)[0] : undefined;
  let content: React.ReactNode;
  switch (section) {
    case "": content = <Overview {...props} base={base} templates={templates} />; break;
    case "expenses": content = <History {...props} />; break;
    case "calendar": content = <Calendar {...props} />; break;
    case "analytics": content = <Analytics {...props} />; break;
    case "budget": content = <Budgets {...props} />; break;
    case "income": content = <MoneyReceived {...props} />; break;
    case "reports": content = <Reports {...props} />; break;
    case "settings": {
      const email = "email" in access && typeof access.email === "string" ? access.email : undefined;
      content = <SettingsPage {...props} templates={templates} privateLink={privateLink} email={email} />;
    }
  }
  return <Shell section={section} viewer={viewer} name={ledger.profile.display_name} categories={ledger.categories} templates={templates}>
    {viewer && !section && <ViewerGate granted />}
    {reminder && <Reminder time={reminder} lastDate={hasTodayExpense ? today : undefined} />}
    {next && <div className="notice upcoming" role="status"><Clock3 size={17} />{next.rule.name} is scheduled for {dayLabel(next.day)}.</div>}
    {content}
  </Shell>;
}
