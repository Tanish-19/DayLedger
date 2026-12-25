import { addDays, dates, daysBetween, monthEnd, monthOf, monthStart, shiftMonth, weekStart } from "./dates";
import type { Expense, Income, Occurrence, Recurring } from "./model";

const rupee = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });
export const money = (paise: number) => rupee.format(paise / 100);
export const utilization = (spent: number, budget: number) => percent.format(spent / budget);
export const sum = (rows: { amount_paise: number }[]) => rows.reduce((total, row) => total + row.amount_paise, 0);
export function roundedRatio(value: number, numerator: number, denominator: number) {
  const scaled = BigInt(value) * BigInt(numerator);
  const divisor = BigInt(denominator);
  const adjustment = divisor / 2n * (scaled < 0n ? -1n : 1n);
  return Number((scaled + adjustment) / divisor);
}
export function totalsBy<T extends { amount_paise: number }>(rows: T[], key: (row: T) => string) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const id = key(row);
    totals.set(id, (totals.get(id) ?? 0) + row.amount_paise);
  }
  return totals;
}
export const rangeExpenses = (rows: Expense[], from: string, to: string) => rows.filter(row => row.spent_on >= from && row.spent_on <= to);
export const rangeIncome = (rows: Income[], from: string, to: string) => rows.filter(row => row.received_on >= from && row.received_on <= to);
export const availableBalance = (opening: number, expenses: Expense[], income: Income[], through: string) =>
  opening + sum(income.filter(i => i.received_on <= through)) - sum(expenses.filter(e => e.spent_on <= through));

export function occurrenceDates(rule: Recurring, from: string, to: string) {
  if (!rule.enabled) return [];
  const first = from > rule.starts_on ? from : rule.starts_on;
  const last = rule.ends_on && rule.ends_on < to ? rule.ends_on : to;
  if (last < first) return [];
  if (rule.period !== "month") {
    const step = rule.interval_count * (rule.period === "week" ? 7 : 1);
    const next = addDays(rule.starts_on, Math.ceil(daysBetween(rule.starts_on, first) / step) * step);
    return Array.from({ length: Math.max(0, Math.floor(daysBetween(next, last) / step) + 1) }, (_, i) => addDays(next, i * step));
  }
  const origin = monthOf(rule.starts_on);
  const anchor = rule.starts_on.slice(-2);
  const result: string[] = [];
  for (let month = origin, i = 1; month <= monthOf(last); month = shiftMonth(origin, i++ * rule.interval_count)) {
    const day = month + "-" + (anchor < monthEnd(month).slice(-2) ? anchor : monthEnd(month).slice(-2));
    if (day >= first && day <= last) result.push(day);
  }
  return result;
}

export function upcomingRecurrences(rules: Recurring[], occurrences: Occurrence[], from: string, to: string, expenses: Expense[] = []) {
  const recorded = new Set(occurrences.map(row => row.recurring_id + ":" + row.occurs_on));
  const matchKey = (day: string, item: Expense | Recurring) =>
    JSON.stringify([day, item.name.toLowerCase(), item.amount_paise, item.category_id, item.payment_method]);
  const booked = new Map<string, number>();
  for (const row of rangeExpenses(expenses, from, to)) {
    if (row.recurring_id || row.generated) continue;
    const key = matchKey(row.spent_on, row);
    booked.set(key, (booked.get(key) ?? 0) + 1);
  }
  return rules.flatMap(rule => occurrenceDates(rule, from, to)
    .filter(day => !recorded.has(rule.id + ":" + day))
    .filter(day => {
      const key = matchKey(day, rule);
      const count = booked.get(key) ?? 0;
      if (count === 0) return true;
      booked.set(key, count - 1);
      return false;
    })
    .map(day => ({ day, rule }))).sort((a, b) => a.day.localeCompare(b.day));
}

export function budgetThreshold(spent: number, budget: number | null) {
  if (budget === null) return null;
  return [100, 90, 75].find(threshold => spent * 100 >= budget * threshold) ?? null;
}

export function monthSummary(input: {
  month: string; today: string; expenses: Expense[]; income: Income[]; opening: number; budget: number | null;
  recurring: Recurring[]; occurrences: Occurrence[];
}) {
  const { month, today, expenses, income, opening, budget, recurring, occurrences } = input;
  const start = monthStart(month);
  const end = monthEnd(month);
  const through = today < end ? today : end;
  const current = monthOf(today) === month;
  const daysElapsed = Math.max(0, daysBetween(start, through) + 1);
  const daysLeft = current ? daysBetween(today, end) : (start > today ? daysBetween(start, end) + 1 : 0);
  const monthExpenses = rangeExpenses(expenses, start, through);
  const spent = sum(monthExpenses);
  const balance = availableBalance(opening, expenses, income, through);
  const remaining = budget === null ? null : budget - spent;
  const dailyAverage = daysElapsed > 0 ? roundedRatio(spent, 1, daysElapsed) : null;
  const discretionary = sum(monthExpenses.filter(e => !e.generated && !e.recurring_id));
  const upcoming = upcomingRecurrences(recurring, occurrences, current ? addDays(today, 1) : start, end, expenses);
  const committed = sum(upcoming.map(row => row.rule)) + sum(rangeExpenses(expenses, addDays(through, 1), end));
  const spendable = Math.max(0, Math.min(balance, remaining ?? balance) - committed);
  const limit = current && daysLeft > 0 ? Number(BigInt(spendable) / BigInt(daysLeft)) : null;
  const canProject = current && (daysElapsed >= 3 || daysLeft === 0);
  const projectedAdditional = canProject ? roundedRatio(discretionary, daysLeft, daysElapsed) + committed : null;
  const projectedSpend = projectedAdditional === null ? null : spent + projectedAdditional;
  const projectedBalance = projectedAdditional === null ? null : balance - projectedAdditional + sum(rangeIncome(income, addDays(today, 1), end));
  const balanceDays = !current ? null : balance <= 0 ? 0 : canProject && spent > 0 ? Number(BigInt(balance) * BigInt(daysElapsed) / BigInt(spent)) : null;
  return {
    spent, balance, remaining, daysElapsed, daysLeft, dailyAverage, limit, projectedSpend, projectedBalance, balanceDays,
    committed, monthExpenses, threshold: budgetThreshold(spent, budget),
    received: sum(rangeIncome(income, start, through)),
    receivedTotal: sum(income.filter(row => row.received_on <= through)),
    todaySpent: sum(rangeExpenses(expenses, today, today)),
    yesterdaySpent: sum(rangeExpenses(expenses, addDays(today, -1), addDays(today, -1))),
    weekSpent: sum(rangeExpenses(expenses, weekStart(today), today)),
  };
}

export function series(rows: Expense[], from: string, to: string, period: "day" | "week" | "month") {
  const key = period === "day" ? (day: string) => day : period === "week" ? weekStart : monthOf;
  const amounts = totalsBy(rows, row => key(row.spent_on));
  const buckets = new Set(dates(from, to).map(key));
  return [...buckets].map(day => ({ day, amount: amounts.get(day) ?? 0 }));
}
