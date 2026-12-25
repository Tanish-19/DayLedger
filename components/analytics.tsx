import { addDays, daysBetween, monthLabel, monthOf, monthStart, shiftMonth, shortDay, weekStart } from "@/lib/dates";
import { money, rangeExpenses, roundedRatio, series, sum, totalsBy } from "@/lib/finance";
import type { Expense, Ledger } from "@/lib/model";
import { selectedRange, type Query } from "@/lib/query";
import { CategoryChart, SpendingChart } from "./charts";
import { Empty, Metric, PageHeading, RangeFilters } from "./common";
import { BudgetProgress } from "./dashboard";
import { Card } from "./ui/card";

export function Analytics({ ledger, path, month, today, query }: {
  ledger: Ledger; path: string; month: string; today: string; query: Query;
}) {
  const { from, to, invalid } = selectedRange(query, month, today);
  const end = to > today ? today : to;
  const rows = invalid ? [] : rangeExpenses(ledger.expenses, from, end);
  const total = sum(rows);
  const ranked = (key: (row: Expense) => string) => [...totalsBy(rows, key)].sort((a, b) => b[1] - a[1]);
  const category = ranked(row => ledger.categories.find(item => item.id === row.category_id)?.name ?? "Uncategorized").map(([label, amount]) => ({ label, amount }));
  const payment = ranked(row => row.payment_method).map(([label, amount]) => ({ label, amount }));
  const daily = ranked(row => row.spent_on);
  const counts = new Map<string, { name: string; count: number; amount: number }>();
  for (const row of rows) {
    const key = row.name.trim().toLocaleLowerCase("en-IN");
    const item = counts.get(key) ?? { name: row.name, count: 0, amount: 0 };
    item.count++;
    item.amount += row.amount_paise;
    counts.set(key, item);
  }
  const frequent = [...counts.values()].filter(item => item.count > 1).sort((a, b) => b.count - a.count || b.amount - a.amount).slice(0, 6);
  const elapsed = Math.max(0, daysBetween(from, end) + 1);
  const resolution = elapsed > 120 ? (elapsed > 730 ? "month" : "week") : "day";
  const trend = series(rows, from, end, resolution).map(row => ({ label: resolution === "month" ? monthLabel(row.day) : shortDay(row.day), amount: row.amount }));
  const trackingStart = ledger.expenses.at(-1)?.spent_on;
  const weekFrom = addDays(weekStart(end), -35);
  const monthlyFrom = monthStart(shiftMonth(monthOf(end), -5));
  const comparisonFrom = (start: string) => trackingStart && trackingStart > start ? trackingStart : start;
  const weeks = series(rangeExpenses(ledger.expenses, weekFrom, end), comparisonFrom(weekFrom), end, "week").map(row => ({ label: shortDay(row.day), amount: row.amount }));
  const months = series(rangeExpenses(ledger.expenses, monthlyFrom, end), comparisonFrom(monthlyFrom), end, "month").map(row => ({ label: monthLabel(row.day), amount: row.amount }));
  const budget = ledger.budgets.find(row => row.month === monthStart(month))?.amount_paise ?? null;
  const monthSpent = sum(ledger.expenses.filter(row => row.spent_on <= today && monthOf(row.spent_on) === month));
  return <>
    <PageHeading title="Analytics" description="Explore how your spending changes over time." />
    <RangeFilters path={path} from={from} to={to} month={month} />
    {invalid ? <Card><p className="form-error" role="alert">Choose an end date on or after the start date.</p></Card> : <>
      <div className="metric-grid"><Metric label="Total spending" value={money(total)} /><Metric label="Average per elapsed day" value={elapsed ? money(roundedRatio(total, 1, elapsed)) : "—"} /><Metric label="Highest spending category" value={category[0]?.label ?? "—"} detail={category[0] ? money(category[0].amount) : undefined} /><Metric label="Highest spending day" value={daily[0] ? shortDay(daily[0][0]) : "—"} detail={daily[0] ? money(daily[0][1]) : undefined} /></div>
      <div className="insight-grid"><Card><div className="card-title"><div><h2>Spending trend</h2><p>{resolution === "day" ? "Daily" : resolution === "week" ? "Weekly" : "Monthly"} totals in the selected range</p></div></div><SpendingChart data={trend} /></Card><Card><div className="card-title"><h2>By category</h2></div><CategoryChart data={category} total={total} /></Card></div>
      <div className="settings-grid"><Card><div className="card-title"><div><h2>Weekly spending</h2><p>Up to six weeks ending in the selected period. The final week may be partial.</p></div></div>{weeks.length > 1 ? <SpendingChart mode="bar" data={weeks} /> : <Empty title="More history needed" />}</Card><Card><div className="card-title"><div><h2>Monthly spending</h2><p>Up to six months ending in the selected period. The final month may be partial.</p></div></div>{months.length > 1 ? <SpendingChart mode="bar" data={months} /> : <Empty title="More history needed" />}</Card></div>
      <div className="settings-grid"><Card><div className="card-title"><h2>Payment methods</h2></div>{payment.length ? <CategoryChart data={payment} total={total} /> : <Empty title="No payment records" />}</Card><Card><div className="card-title"><div><h2>Budget versus actual</h2><p>{monthLabel(month)}</p></div></div><BudgetProgress spent={monthSpent} budget={budget} />
      <h3 className="subheading">Most frequent expenses</h3>{frequent.length ? <dl className="forecast-list">{frequent.map(item => <div key={item.name}><dt>{item.name} · {item.count} entries</dt><dd>{money(item.amount)}</dd></div>)}</dl> : <p className="muted">Repeated expense names will appear here.</p>}</Card></div>
    </>}
  </>;
}
