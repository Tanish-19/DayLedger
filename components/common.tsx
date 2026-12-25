import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { monthLabel, monthOf, shiftMonth, validMonth } from "@/lib/dates";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

export function PageHeading({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
export function MonthPicker({ month, path, today }: { month: string; path: string; today: string }) {
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  return <div className="period-controls">
    {validMonth(previous) && <Button variant="outline" asChild><Link prefetch={false} href={path + "?month=" + previous} aria-label="Previous month"><ChevronLeft size={18} /></Link></Button>}
    <form action={path} className="month-form"><label className="sr-only" htmlFor="month-picker">Month and year</label><input id="month-picker" name="month" aria-label="Month and year" title={monthLabel(month)} type="month" min="1900-01" max="2100-12" defaultValue={month} key={month} required /><Button variant="outline" type="submit">Go</Button></form>
    {validMonth(next) && <Button variant="outline" asChild><Link prefetch={false} href={path + "?month=" + next} aria-label="Next month"><ChevronRight size={18} /></Link></Button>}
    <Button variant="ghost" asChild><Link prefetch={false} href={path + "?month=" + monthOf(today) + (path.endsWith("/calendar") ? "&day=" + today : "")}>Today</Link></Button>
  </div>;
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="empty"><span><Inbox size={23} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
export function Metric({ label, value, detail, icon }: { label: string; value: string; detail?: string; icon?: React.ReactNode }) {
  return <Card className="metric"><div className="metric-head"><span>{label}</span>{icon && <span className="metric-icon">{icon}</span>}</div><strong>{value}</strong>{detail && <small>{detail}</small>}</Card>;
}
export function RangeFilters({ path, from, to, month }: { path: string; from: string; to: string; month: string }) {
  return <div className="panel range-controls">
    <form action={path} className="filter-grid range-filter"><label>Month<input type="month" name="month" key={month} defaultValue={month} min="1900-01" max="2100-12" /></label><Button variant="outline" type="submit">View month</Button></form>
    <form action={path} className="filter-grid range-filter">
      <input type="hidden" name="month" value={month} />
      <label>From<input type="date" name="from" key={from} defaultValue={from} required /></label>
      <label>Through<input type="date" name="to" key={to} defaultValue={to} required /></label>
      <Button type="submit">Apply dates</Button>
    </form>
  </div>;
}
