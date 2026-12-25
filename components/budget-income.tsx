import { ArrowDownLeft, CircleAlert, Target } from "lucide-react";
import { dayLabel, monthEnd, monthLabel, monthStart } from "@/lib/dates";
import { availableBalance, budgetThreshold, money, monthSummary, rangeIncome, sum } from "@/lib/finance";
import type { Ledger } from "@/lib/model";
import { ActionForm } from "./action-form";
import { Empty, Metric, MonthPicker, PageHeading } from "./common";
import { BudgetProgress } from "./dashboard";
import { Card } from "./ui/card";

const units = (paise?: number) => paise === undefined ? "" : paise / 100;
type Props = { ledger: Ledger; viewer: boolean; path: string; month: string; today: string };

export function Budgets({ ledger, viewer, path, month, today }: Props) {
  const date = monthStart(month);
  const amount = ledger.budgets.find(row => row.month === date)?.amount_paise ?? null;
  const result = monthSummary({
    month, today, expenses: ledger.expenses, income: ledger.income, opening: ledger.settings.opening_paise,
    budget: amount, recurring: ledger.recurring, occurrences: ledger.occurrences,
  });
  const limits = ledger.categoryBudgets.filter(row => row.month === date);
  return <>
    <PageHeading title="Budgets" description={monthLabel(month)} action={<MonthPicker month={month} path={path} today={today} />} />
    {result.threshold && <div className={result.threshold === 100 ? "notice danger-notice" : "notice"}><CircleAlert size={19} />{result.threshold === 100 ? "You’ve reached your monthly budget." : "You’ve used at least " + result.threshold + "% of your monthly budget."}</div>}
    <div className="metric-grid budget-metrics"><Metric label="Spent" value={money(result.spent)} /><Metric label="Remaining budget" value={result.remaining === null ? "—" : money(result.remaining)} /><Metric label="Daily spending limit" value={result.limit === null ? "—" : money(result.limit)} /><Metric label="Days remaining" value={String(result.daysLeft)} /></div>
    <div className="settings-grid">
      <Card><div className="card-title"><h2>Monthly limit</h2><span className="metric-icon"><Target size={19} /></span></div><BudgetProgress spent={result.spent} budget={amount} />
        {!viewer && <><ActionForm intent="budget" fields={{ month }} label="Save monthly budget"><label>Monthly budget (₹)<input name="amount_paise" inputMode="decimal" required defaultValue={units(amount ?? undefined)} /></label></ActionForm>
        {amount !== null && <ActionForm intent="budget-delete" fields={{ month }} label="Remove budget" danger confirm="Remove this monthly budget and its category limits?" />}</>}
      </Card>
      <Card><div className="card-title"><h2>Category limits</h2></div>
        {limits.length === 0 && <Empty title="No category budgets" />}
        {limits.map(limit => {
          const category = ledger.categories.find(row => row.id === limit.category_id);
          const spent = sum(result.monthExpenses.filter(row => row.category_id === limit.category_id));
          const threshold = budgetThreshold(spent, limit.amount_paise);
          return <div className="setting-row" key={limit.category_id}><strong>{category?.name ?? "Category"}</strong>
            {threshold && <small className={threshold === 100 ? "form-error" : "warning"}>{threshold === 100 ? "Limit reached" : threshold + "% threshold reached"}</small>}
            <BudgetProgress spent={spent} budget={limit.amount_paise} />
            {!viewer && <ActionForm intent="category-budget-delete" fields={{ month, category_id: limit.category_id }} label="Remove limit" danger confirm="Remove this category budget?" />}
          </div>;
        })}
        {!viewer && amount !== null && <ActionForm intent="category-budget" fields={{ month }} label="Save category limit">
          <div className="field-grid"><label>Category<select name="category_id" required>{ledger.categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Limit (₹)<input name="amount_paise" required inputMode="decimal" /></label></div>
        </ActionForm>}
      </Card>
    </div>
  </>;
}

export function MoneyReceived({ ledger, viewer, path, month, today }: Props) {
  const end = monthEnd(month);
  const through = end > today ? today : end;
  const records = rangeIncome(ledger.income, monthStart(month), end);
  const received = sum(records.filter(row => row.received_on <= through));
  return <>
    <PageHeading title="Money received" description={monthLabel(month)} action={<MonthPicker month={month} path={path} today={today} />} />
    <div className="metric-grid"><Metric label="Received this month" value={money(received)} icon={<ArrowDownLeft size={18} />} /><Metric label="Opening balance" value={money(ledger.settings.opening_paise)} detail="Starting funds for the ledger" /><Metric label="Available balance" value={money(availableBalance(ledger.settings.opening_paise, ledger.expenses, ledger.income, through))} detail={"As of " + dayLabel(through)} /></div>
    <div className={viewer ? "" : "settings-grid"}>
      {!viewer && <Card><div className="card-title"><h2>Record money received</h2></div><ActionForm intent="income" freshId label="Save income" reset>
        <label>Source<input name="source" placeholder="e.g. Internship stipend" required maxLength={100} /></label><div className="field-grid"><label>Amount (₹)<input name="amount_paise" inputMode="decimal" required /></label><label>Date<input name="received_on" type="date" defaultValue={today} required /></label></div><label>Notes<textarea name="notes" rows={2} maxLength={1000} /></label></ActionForm></Card>}
      <Card><div className="card-title"><h2>Income history</h2></div>
        {records.length === 0 && <Empty title="No income records this month" />}
        {records.map(record => <div className="setting-row" key={record.id}>
          <div className="income-row"><div><strong>{record.source}</strong><small>{dayLabel(record.received_on)}{record.received_on > today ? " · Future dated" : ""}</small></div><b>+{money(record.amount_paise)}</b></div>
          {record.notes && <p className="muted">{record.notes}</p>}
          {!viewer && <details className="inline-details"><summary>Edit income</summary>
            <ActionForm intent="income" fields={{ id: record.id }} label="Save income"><label>Source<input name="source" required maxLength={100} defaultValue={record.source} /></label><div className="field-grid"><label>Amount (₹)<input name="amount_paise" inputMode="decimal" required defaultValue={units(record.amount_paise)} /></label><label>Date<input name="received_on" type="date" required defaultValue={record.received_on} /></label></div><label>Notes<textarea name="notes" maxLength={1000} defaultValue={record.notes} /></label></ActionForm>
            <ActionForm intent="income-delete" fields={{ id: record.id }} label="Delete income" danger confirm="Delete this income record?" />
          </details>}
        </div>)}
      </Card>
    </div>
  </>;
}
