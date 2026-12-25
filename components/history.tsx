import Link from "next/link";
import { CalendarDays, ChevronDown, Search } from "lucide-react";
import { calendarDays, dayLabel, monthLabel, monthOf, validDay } from "@/lib/dates";
import { money, rangeExpenses, sum, totalsBy } from "@/lib/finance";
import { payments, type Expense, type Ledger } from "@/lib/model";
import { queryValue, selectedRange, type Query } from "@/lib/query";
import { amount } from "@/lib/validation";
import { Empty, MonthPicker, PageHeading } from "./common";
import { Transaction } from "./transactions";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

export function History({ ledger, viewer, query, path, month, today }: {
  ledger: Ledger; viewer: boolean; query: Query; path: string; month: string; today: string;
}) {
  const { from, to, invalid } = selectedRange(query, month);
  const search = (queryValue(query, "q") ?? "").slice(0, 100);
  const category = queryValue(query, "category") ?? "";
  const payment = queryValue(query, "payment") ?? "";
  const minimum = queryValue(query, "min") ?? "";
  const maximum = queryValue(query, "max") ?? "";
  const min = amount.safeParse(minimum);
  const max = amount.safeParse(maximum);
  const sort = queryValue(query, "sort") ?? "newest";
  const mismatched = invalid || Boolean(minimum && minimum !== "0" && !min.success) || Boolean(maximum && maximum !== "0" && !max.success) || (min.success && max.success && min.data > max.data);
  const matches = mismatched ? [] : rangeExpenses(ledger.expenses, from, to).filter(row =>
    (!category || row.category_id === category) && (!payment || row.payment_method === payment) &&
    (!search || row.name.toLowerCase().includes(search.toLowerCase().trim())) &&
    (!min.success || row.amount_paise >= min.data) && (maximum !== "0") && (!max.success || row.amount_paise <= max.data));
  const grouped = new Map<string, Expense[]>();
  for (const expense of matches) {
    const group = grouped.get(expense.spent_on) ?? [];
    group.push(expense);
    grouped.set(expense.spent_on, group);
  }
  const groups = [...grouped].sort((a, b) => sort === "oldest" ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0]));
  const pageCount = Math.max(1, Math.ceil(groups.length / 12));
  const page = Math.max(1, Math.min(pageCount, Math.floor(Number(queryValue(query, "page")) || 1)));
  function pageLink(value: number) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) if (typeof val === "string") params.set(key, val);
    params.set("page", String(value));
    return path + "?" + params;
  }
  return <>
    <PageHeading title="Transactions" description="Review spending by day." action={<MonthPicker month={month} path={path} today={today} />} />
    <form className="panel filter-grid history-filters" action={path} key={[search, category, payment, from, to, minimum, maximum, sort].join("|")}>
      <input name="month" type="hidden" value={month} />
      <label>Expense name<input name="q" placeholder="Search expenses" maxLength={100} defaultValue={search} /></label>
      <label>Category<select name="category" defaultValue={category}><option value="">All categories</option>{ledger.categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label>Payment<select name="payment" defaultValue={payment}><option value="">All methods</option>{payments.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Sort<select name="sort" defaultValue={sort}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest amount per day</option><option value="lowest">Lowest amount per day</option></select></label>
      <label>From<input name="from" type="date" defaultValue={from} /></label><label>Through<input name="to" type="date" defaultValue={to} /></label>
      <label>Minimum (₹)<input name="min" inputMode="decimal" defaultValue={minimum} placeholder="Any" /></label><label>Maximum (₹)<input name="max" inputMode="decimal" defaultValue={maximum} placeholder="Any" /></label>
      <div className="button-row full-field"><Button type="submit"><Search size={17} />Apply filters</Button><Button asChild variant="ghost"><Link href={path + "?month=" + month} prefetch={false}>Clear filters</Link></Button></div>
    </form>
    {mismatched && <p className="form-error" role="alert">Check the date and amount ranges. The minimum must be at or below the maximum.</p>}
    {groups.length ? <><p className="result-count">{matches.length} {matches.length === 1 ? "expense" : "expenses"} · {money(sum(matches))}</p>
      <div className="history-list">{groups.slice((page - 1) * 12, page * 12).map(([day, rows], index) => {
        if (sort === "highest" || sort === "lowest") rows.sort((a, b) => sort === "highest" ? b.amount_paise - a.amount_paise : a.amount_paise - b.amount_paise);
        if (sort === "oldest") rows.reverse();
        return <details className="panel day-group" key={day} open={index === 0}>
          <summary><span className="day-icon"><CalendarDays size={18} /></span><span><strong>{dayLabel(day)}</strong><small>{rows.length} {rows.length === 1 ? "expense" : "expenses"}</small></span><b>{money(sum(rows))}</b><ChevronDown className="detail-chevron" size={17} /></summary>
          <div>{rows.map(expense => <Transaction key={expense.id} expense={expense} ledger={ledger} viewer={viewer} detailed />)}</div>
        </details>;
      })}</div>
      {pageCount > 1 && <div className="pagination">{page > 1 && <Button variant="outline" asChild><Link prefetch={false} href={pageLink(page - 1)}>Previous</Link></Button>}<span>Page {page} of {pageCount}</span>{page < pageCount && <Button variant="outline" asChild><Link prefetch={false} href={pageLink(page + 1)}>Next</Link></Button>}</div>}
    </> : !mismatched && <Card><Empty title="No matching expenses">Try a different date range or filter.</Empty></Card>}
  </>;
}

export function Calendar({ ledger, viewer, query, path, month, today }: {
  ledger: Ledger; viewer: boolean; query: Query; path: string; month: string; today: string;
}) {
  const chosen = queryValue(query, "day") ?? "";
  const selected = validDay(chosen) && monthOf(chosen) === month ? chosen : monthOf(today) === month ? today : month + "-01";
  const totals = totalsBy(ledger.expenses, row => row.spent_on);
  const values = calendarDays(month);
  const records = ledger.expenses.filter(expense => expense.spent_on === selected);
  const largest = Math.max(1, ...values.map(day => totals.get(day) ?? 0));
  const amountLabel = (paise: number) => paise < 100_000 ? money(paise) : "₹" + new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(paise / 100);
  return <>
    <PageHeading title="Calendar" description="Select a date to see its expenses." action={<MonthPicker month={month} path={path} today={today} />} />
    <div className="calendar-layout">
      <Card className="calendar-panel">
        <div className="card-title"><h2>{monthLabel(month)}</h2><span className="muted">Daily totals</span></div>
        <div className="calendar-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => <div key={day} className="calendar-weekday">{day}</div>)}
          {values.map(day => {
            if (monthOf(day) !== month) return <div className="calendar-day out" aria-hidden="true" key={day}>{Number(day.slice(-2))}</div>;
            const amount = totals.get(day);
            const label = amount ? money(amount) : day > today ? "Future date" : "No recorded expenses";
            return <Link prefetch={false} aria-current={selected === day ? "date" : undefined} className={["calendar-day", day === today && "today", day === selected && "selected", day > today && "future", amount && amount * 2 >= largest && "higher"].filter(Boolean).join(" ")} href={path + "?month=" + month + "&day=" + day + "#calendar-detail"} key={day} aria-label={dayLabel(day) + ", " + label}>
              <span>{Number(day.slice(-2))}</span><small title={label}>{amount ? amountLabel(amount) : day > today ? "·" : "—"}</small>
            </Link>;
          })}
        </div>
        <div className="calendar-key"><span><i className="today-key" />Today</span><span>— No expenses</span><span>· Future date</span></div>
      </Card>
      <Card id="calendar-detail" className="calendar-detail" aria-live="polite"><div className="card-title"><div><h2>{dayLabel(selected)}</h2><p>{records.length} {records.length === 1 ? "transaction" : "transactions"}</p></div><strong>{money(sum(records))}</strong></div>
        {records.length ? records.map(expense => <Transaction key={expense.id} expense={expense} ledger={ledger} viewer={viewer} detailed />) :
          <Empty title={selected > today ? "Upcoming date" : "No expenses on this day"} />}
      </Card>
    </div>
  </>;
}
