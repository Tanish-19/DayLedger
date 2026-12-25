import Link from "next/link";
import { addDays, dayLabel } from "@/lib/dates";
import { money, upcomingRecurrences } from "@/lib/finance";
import { categoryIcons, payments, type Category, type ExpenseFields, type Ledger, type Recurring, type Template } from "@/lib/model";
import { ActionForm } from "./action-form";
import { Empty, PageHeading } from "./common";
import { Appearance, InstallApp } from "./preferences";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { MobileSections } from "./mobile-sections";
import { ViewerLink } from "./viewer-link";

export function DisplaySettings() {
  return <>
    <Card><div className="card-title"><h2>Appearance</h2></div><Appearance /></Card>
    <Card><div className="card-title"><h2>Install DayLedger</h2></div><InstallApp /></Card>
  </>;
}
function ExpenseFieldsForm({ categories, values }: { categories: Category[]; values?: ExpenseFields }) {
  return <div className="field-grid">
    <label>Name<input name="name" maxLength={100} required defaultValue={values?.name} /></label>
    <label>Amount (₹)<input name="amount_paise" inputMode="decimal" required defaultValue={values ? values.amount_paise / 100 : ""} /></label>
    <label>Category<select name="category_id" required defaultValue={values?.category_id}>{categories.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}</select></label>
    <label>Payment method<select name="payment_method" defaultValue={values?.payment_method ?? "UPI"}>{payments.map(method => <option key={method}>{method}</option>)}</select></label>
  </div>;
}
function CategoryForm({ item }: { item?: Category }) {
  return <ActionForm intent="category" fields={item ? { id: item.id } : undefined} freshId={!item} label={item ? "Save category" : "Add category"} reset={!item}>
    <div className="field-grid"><label>Category name<input name="name" required maxLength={60} defaultValue={item?.name} /></label><label>Icon<select name="icon" defaultValue={item?.icon ?? "other"}>{categoryIcons.map(icon => <option key={icon} value={icon}>{icon[0].toUpperCase() + icon.slice(1)}</option>)}</select></label></div>
  </ActionForm>;
}
function TemplateForm({ item, categories, position }: { item?: Template; categories: Category[]; position: number }) {
  return <ActionForm intent="template" fields={item ? { id: item.id } : undefined} freshId={!item} label={item ? "Save shortcut" : "Add shortcut"} reset={!item}>
    <ExpenseFieldsForm categories={categories} values={item} /><label>Display order<input name="position" type="number" min="0" max="100000" required defaultValue={item?.position ?? position} /></label>
  </ActionForm>;
}
function RecurringForm({ item, categories, today }: { item?: Recurring; categories: Category[]; today: string }) {
  return <ActionForm intent="recurring" fields={item ? { id: item.id } : undefined} freshId={!item} label={item ? "Save schedule" : "Add recurring expense"} reset={!item}>
    <ExpenseFieldsForm categories={categories} values={item} />
    <div className="field-grid"><label>Starts<input name="starts_on" type="date" defaultValue={item?.starts_on ?? today} required /></label><label>Ends (optional)<input name="ends_on" type="date" defaultValue={item?.ends_on ?? ""} /></label>
      <label>Repeat unit<select name="period" defaultValue={item?.period ?? "month"}><option value="day">Days</option><option value="week">Weeks</option><option value="month">Months</option></select></label>
      <label>Repeat every<input name="interval_count" type="number" min="1" max="365" required defaultValue={item?.interval_count ?? 1} /></label>
      <label>Status<select name="enabled" defaultValue={item?.enabled === false ? "no" : "yes"}><option value="yes">Enabled</option><option value="no">Paused</option></select></label></div>
  </ActionForm>;
}

export function SettingsPage({ ledger, templates, privateLink, viewer, today, email }: {
  ledger: Ledger; templates: Template[]; privateLink: boolean; viewer: boolean; today: string; email?: string;
}) {
  if (viewer) return <><PageHeading title="Settings" description="Preferences for this device." /><MobileSections base="/view" /><div className="settings-grid"><DisplaySettings /></div></>;
  const upcoming = upcomingRecurrences(ledger.recurring, ledger.occurrences, addDays(today, 1), addDays(today, 30), ledger.expenses);
  const nextPosition = Math.min(100000, Math.max(0, ...templates.map(item => item.position)) + 10);
  return <>
    <PageHeading title="Settings" description="Manage your ledger and the link you share with family." />
    <MobileSections base="/admin" />
    <div className="settings-index">
      <Link href="#account">Account</Link><Link href="#sharing">Family access</Link><Link href="#categories">Categories</Link><Link href="#shortcuts">Quick add</Link><Link href="#recurring">Recurring</Link><Link href="#reminders">Reminders</Link>
    </div>
    <div className="settings-grid">
      <Card id="account"><div className="card-title"><h2>Profile</h2></div>{email && <p className="muted">{email}</p>}
        <ActionForm intent="profile" label="Save profile"><label>Display name<input name="display_name" defaultValue={ledger.profile.display_name} maxLength={80} /></label></ActionForm>
        <div className="setting-row button-row"><Button asChild variant="outline"><Link href="/reset-password">Change password</Link></Button><ActionForm intent="logout" label="Sign out" danger /></div>
      </Card>
      <Card id="sharing"><div className="card-title"><h2>Family viewing link</h2></div><ViewerLink active={privateLink} /></Card>
      <Card><div className="card-title"><h2>Opening balance</h2></div><p className="muted">Enter the funds you had before your earliest ledger transaction. Your balance carries forward automatically.</p>
        <ActionForm intent="opening" label="Save opening balance"><label>Amount (₹)<input name="opening_paise" inputMode="decimal" required defaultValue={ledger.settings.opening_paise / 100} /></label></ActionForm>
        <div className="setting-row button-row"><Button asChild variant="outline"><Link href="/admin/budget">Manage budgets</Link></Button><Button asChild variant="outline"><Link href="/admin/reports">Export reports</Link></Button></div>
      </Card>
      <Card id="reminders"><div className="card-title"><h2>Daily entry reminder</h2></div><p className="muted">The reminder appears while DayLedger is open after your chosen time. Leave the time blank to turn it off.</p>
        <ActionForm intent="reminder" label="Save reminder"><label>Reminder time (IST)<input type="time" name="reminder_time" defaultValue={ledger.settings.reminder_time?.slice(0, 5) ?? ""} /></label></ActionForm>
      </Card>
      <DisplaySettings />
      <Card id="categories"><div className="card-title"><h2>Categories</h2></div><CategoryForm />
        {ledger.categories.map(item => <details className="setting-row inline-details" key={item.id}><summary>{item.name}</summary>
          <CategoryForm item={item} /><ActionForm intent="category-delete" fields={{ id: item.id }} label="Delete category" confirm={"Delete " + item.name + "?"} danger />
        </details>)}
      </Card>
      <Card id="shortcuts"><div className="card-title"><h2>Quick-add shortcuts</h2></div><p className="muted">Shortcuts appear in order from lowest to highest display number.</p>
        <TemplateForm categories={ledger.categories} position={nextPosition} />
        {templates.map(item => <details className="setting-row inline-details" key={item.id}><summary>{item.name} · {money(item.amount_paise)}</summary>
          <TemplateForm item={item} categories={ledger.categories} position={item.position} /><ActionForm intent="template-delete" fields={{ id: item.id }} label="Delete shortcut" confirm={"Delete " + item.name + "?"} danger />
        </details>)}
      </Card>
      <Card id="recurring"><div className="card-title"><h2>Recurring expenses</h2></div><p className="muted">Due expenses are recorded when you open the admin ledger. Monthly schedules use the month’s last day when the chosen date falls beyond it.</p>
        <RecurringForm categories={ledger.categories} today={today} />
        {ledger.recurring.map(item => <details className="setting-row inline-details" key={item.id}><summary>{item.name} · {money(item.amount_paise)} · {item.enabled ? "Enabled" : "Paused"}</summary>
          <RecurringForm item={item} categories={ledger.categories} today={today} /><ActionForm intent="recurring-delete" fields={{ id: item.id }} label="Delete schedule" danger confirm="Remove this schedule? Existing expenses will stay in the ledger." />
        </details>)}
      </Card>
      <Card><div className="card-title"><div><h2>Upcoming recurring expenses</h2><p>Next 30 days · Scheduled</p></div></div>
        {upcoming.length ? <dl className="forecast-list">{upcoming.slice(0, 20).map(({ day, rule }) => <div key={rule.id + day}><dt>{rule.name} · {dayLabel(day)}</dt><dd>{money(rule.amount_paise)}</dd></div>)}</dl> : <Empty title="No upcoming expenses scheduled" />}
        {upcoming.length > 20 && <p className="muted">Showing the first 20 of {upcoming.length} scheduled expenses.</p>}
      </Card>
    </div>
  </>;
}
