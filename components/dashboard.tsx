import Link from "next/link";
import { ArrowDownLeft, CalendarDays, ChartLine, CircleAlert, Compass, IndianRupee, Target, Wallet } from "lucide-react";
import { dayLabel, monthLabel, monthOf, monthStart, shortDay } from "@/lib/dates";
import { money, monthSummary, series, totalsBy, utilization } from "@/lib/finance";
import type { Ledger, Template } from "@/lib/model";
import { CategoryChart, SpendingChart } from "./charts";
import { Empty, Metric, MonthPicker, PageHeading } from "./common";
import { ExpenseDialog } from "./expense-form";
import { Transaction } from "./transactions";
import { Card } from "./ui/card";

export function BudgetProgress({ spent, budget }: { spent: number; budget: number | null }) {
  if (budget === null) return <p className="muted">No budget set for this month.</p>;
  const percentage = Math.min(100, Math.max(0, Math.floor(spent * 100 / budget)));
  return <div className="budget-progress">
    <div><span>Budget used</span><strong>{utilization(spent, budget)}</strong></div>
    <progress aria-label="Budget used" max={100} value={percentage} className={percentage >= 100 ? "over" : percentage >= 75 ? "warn" : ""} />
    <div><span>{money(spent)} spent</span><span>{money(budget)} budget</span></div>
  </div>;
}

export function Overview({ ledger, viewer, base, today, month, templates }: {
  ledger: Ledger; viewer: boolean; base: string; today: string; month: string; templates: Template[];
}) {
  const budget = ledger.budgets.find(row => row.month === monthStart(month))?.amount_paise ?? null;
  const result = monthSummary({
    month, today, expenses: ledger.expenses, income: ledger.income, opening: ledger.settings.opening_paise,
    budget, recurring: ledger.recurring, occurrences: ledger.occurrences,
  });
  const current = monthOf(today) === month;
  const historic = month < monthOf(today);
  const categories = [...totalsBy(result.monthExpenses, row => row.category_id)]
    .sort((a, b) => b[1] - a[1]).map(([id, amount]) => ({ label: ledger.categories.find(category => category.id === id)?.name ?? "Uncategorized", amount }));
  const seriesEnd = current ? today : month + "-" + String(result.daysElapsed || 1).padStart(2, "0");
  const daily = series(result.monthExpenses, monthStart(month), seriesEnd, "day").map(row => ({ label: shortDay(row.day), amount: row.amount }));
  const show = (amount: number | null) => amount === null ? "—" : money(amount);
  const insights = [
    result.projectedSpend !== null && budget !== null && result.projectedSpend > budget ? "At this rate, spending could exceed your monthly budget." : "",
    result.projectedBalance !== null && result.projectedBalance >= 0 && result.daysLeft > 0 ? "At your current spending rate, your balance should last through this month." : "",
    result.projectedBalance !== null && result.projectedBalance < 0 ? "Your projected month-end balance is below zero." : "",
    result.limit !== null ? "You can spend up to about " + money(result.limit) + " per day within your remaining funds and budget." : "",
    categories[0] ? categories[0].label + " is your largest spending category." : "",
  ].filter(Boolean);
  return <>
    <PageHeading title="Overview" description={monthLabel(month) + (current ? " · As of " + dayLabel(today) : "")} action={<MonthPicker month={month} path={base} today={today} />} />
    {result.threshold && <div className={result.threshold === 100 ? "notice danger-notice" : "notice"} role="status"><CircleAlert size={19} /><span>{result.threshold === 100 ? "You’ve reached your monthly budget." : "You’ve used at least " + result.threshold + "% of your monthly budget."}</span></div>}
    <div className="overview-top">
      <Card className="balance-card"><div className="balance-label"><span className="balance-icon"><Wallet size={21} /></span><span>Available balance</span></div><strong>{show(result.balance)}</strong><p>{historic ? "Funds carried forward at month end" : "Opening balance plus all income, less expenses"}</p>
      <div className="balance-footer"><span><ArrowDownLeft size={16} /> Total money received</span><b>{money(result.receivedTotal)}</b></div></Card>
      <Card className="budget-card"><div className="card-title"><div><h2>Monthly budget</h2><p>{monthLabel(month)}</p></div><span className="metric-icon"><Target size={19} /></span></div><div className="budget-value"><strong>{show(result.remaining)}</strong><span>Remaining budget</span></div><BudgetProgress spent={result.spent} budget={budget} />{!viewer && budget === null && <Link className="text-link" href={base + "/budget?month=" + month}>Set a monthly budget</Link>}</Card>
    </div>
    <div className="metric-grid">
      {current && <><Metric label="Today" value={money(result.todaySpent)} icon={<IndianRupee size={17} />} /><Metric label="Yesterday" value={money(result.yesterdaySpent)} icon={<CalendarDays size={17} />} /><Metric label="This week" value={money(result.weekSpent)} detail="Monday through today" icon={<ChartLine size={17} />} /></>}
      <Metric label="This month" value={money(result.spent)} detail={monthLabel(month)} icon={<CalendarDays size={17} />} />
    </div>
    {!viewer && templates.length > 0 && <Card><div className="card-title"><h2>Quick add</h2><Link className="text-link" href={base + "/settings#shortcuts"}>Manage shortcuts</Link></div><div className="quick-list">{templates.slice(0, 8).map(item => <ExpenseDialog categories={ledger.categories} shortcut={item} key={item.id} />)}</div></Card>}
    <div className="insight-grid">
      <Card><div className="card-title"><div><h2>Spending trend</h2><p>Daily spending in {monthLabel(month)}</p></div><Link className="text-link" href={base + "/analytics?month=" + month}>Analytics</Link></div><SpendingChart data={daily} /></Card>
      <Card><div className="card-title"><div><h2>By category</h2><p>Share of monthly expenses</p></div></div><CategoryChart data={categories} total={result.spent} /></Card>
    </div>
    <div className="insight-grid bottom-grid">
      <Card><div className="card-title"><h2>Recent transactions</h2><Link className="text-link" href={base + "/expenses?month=" + month}>View history</Link></div>
        {result.monthExpenses.length > 0 ? result.monthExpenses.slice(0, 6).map(expense => <Transaction key={expense.id} expense={expense} ledger={ledger} viewer={viewer} />) : <Empty title="No expenses this month">{viewer ? "Expenses will appear here when they’re recorded." : "Add an expense to start tracking your spending."}</Empty>}
      </Card>
      <Card><div className="card-title"><div><h2>Spending forecast</h2><p>Estimates based on recorded spending.</p></div><span className="metric-icon"><Compass size={19} /></span></div>
        <dl className="forecast-list"><div><dt>Average per elapsed day</dt><dd>{show(result.dailyAverage)}</dd></div><div><dt>Days remaining</dt><dd>{result.daysLeft}</dd></div><div><dt>Recommended daily limit</dt><dd>{show(result.limit)}</dd></div>
          {current && <><div><dt>Upcoming commitments</dt><dd>{money(result.committed)}</dd></div><div><dt>Projected month-end spending</dt><dd>{show(result.projectedSpend)}</dd></div><div><dt>Projected month-end balance</dt><dd>{show(result.projectedBalance)}</dd></div><div><dt>Balance may last</dt><dd>{result.balanceDays === null ? "—" : result.balanceDays + " days"}</dd></div></>}
        </dl>
        {current && result.projectedSpend === null && <p className="muted">Month-end projections appear after three calendar days.</p>}
        {insights.length > 0 && <ul className="forecast-insights">{insights.map(insight => <li key={insight}>{insight}</li>)}</ul>}
      </Card>
    </div>
  </>;
}
