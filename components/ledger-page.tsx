import { notFound, redirect } from "next/navigation";
import { Clock3 } from "lucide-react";
import { adminAccess, service, viewerAccess } from "@/lib/access";
import { addDays, dayLabel, kolkataNow } from "@/lib/dates";
import { configured } from "@/lib/env";
import { upcomingRecurrences } from "@/lib/finance";
import { checked, loadLedger, loadTemplates } from "@/lib/ledger";
import { selectedMonth, type Query } from "@/lib/query";
import { Analytics } from "./analytics";
import { AuthPanel } from "./auth-panel";
import { Budgets, MoneyReceived } from "./budget-income";
import { Overview } from "./dashboard";
import { Calendar, History } from "./history";
import { Reminder } from "./reminder";
import { Reports } from "./reports";
import { SettingsPage } from "./settings";
import { Shell, sections } from "./shell";
import { ViewerGate } from "./viewer-gate";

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
  const ledger = await loadLedger(db, owner, !viewer);
  const templates = viewer ? [] : await loadTemplates(db, owner);
  const today = kolkataNow().date;
  const month = selectedMonth(query, today);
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
      const active = !viewer && Boolean(checked(await service().from("viewer_tokens").select("created_at").eq("owner_id", owner).maybeSingle()));
      const email = viewer ? undefined : (await db.auth.getClaims()).data?.claims.email;
      content = <SettingsPage {...props} templates={templates} privateLink={active} email={email} />;
    }
  }
  return <Shell section={section} viewer={viewer} name={ledger.profile.display_name} categories={ledger.categories} templates={templates}>
    {viewer && !section && <ViewerGate granted />}
    {!viewer && ledger.settings.reminder_time && <Reminder time={ledger.settings.reminder_time} lastDate={ledger.expenses.find(row => row.spent_on <= today)?.spent_on} />}
    {next && <div className="notice upcoming" role="status"><Clock3 size={17} />{next.rule.name} is scheduled for {dayLabel(next.day)}.</div>}
    {content}
  </Shell>;
}
