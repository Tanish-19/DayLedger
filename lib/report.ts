import { dayLabel, monthOf, monthStart } from "./dates";
import { availableBalance, money, rangeExpenses, rangeIncome, sum, totalsBy, utilization } from "./finance";
import type { Ledger } from "./model";

export function makeReport(ledger: Ledger, from: string, to: string, today: string) {
  const through = today < to ? today : to;
  const expenses = rangeExpenses(ledger.expenses, from, through);
  const income = rangeIncome(ledger.income, from, through);
  const months = ledger.budgets.filter(row => monthOf(row.month) >= monthOf(from) && monthOf(row.month) <= monthOf(to));
  const categoryNames = new Map(ledger.categories.map(row => [row.id, row.name]));
  const totalSpent = sum(expenses);
  const categories = [...totalsBy(expenses, row => row.category_id)].sort((a, b) => b[1] - a[1]);
  const budgets = months.map(item => [
    monthOf(item.month),
    money(item.amount_paise),
    utilization(sum(rangeExpenses(ledger.expenses, item.month, through).filter(row => monthStart(monthOf(row.spent_on)) === item.month)), item.amount_paise),
  ]);
  const transactions = [
    ...expenses.map(row => [row.spent_on, "Expense", row.name, categoryNames.get(row.category_id) ?? "", row.payment_method, money(row.amount_paise), row.notes]),
    ...income.map(row => [row.received_on, "Income", row.source, "", "", money(row.amount_paise), row.notes]),
  ].sort((a, b) => b[0].localeCompare(a[0]));
  return {
    from, to,
    summary: [
      ["Total expenses", money(totalSpent)],
      ["Money received", money(sum(income))],
      ["Available balance as of " + dayLabel(through), money(availableBalance(ledger.settings.opening_paise, ledger.expenses, ledger.income, through))],
    ],
    budgets,
    categories: categories.map(([id, amount]) => [categoryNames.get(id) ?? "Uncategorized", money(amount)]),
    transactions,
  };
}
export const transactionHeaders = ["Date", "Type", "Name or source", "Category", "Payment", "Amount (₹)", "Notes"];

export function csvCell(value: string) {
  const formula = /^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value);
  return '"' + ((formula ? "'" : "") + value).replaceAll('"', '""') + '"';
}
export function csvReport(report: ReturnType<typeof makeReport>) {
  const rows = [
    ["DayLedger report", report.from, report.to], [], ["Summary", "Amount (₹)"], ...report.summary, [],
    ["Budget month", "Budget (₹)", "Full month used"], ...report.budgets, [],
    ["Category", "Spent (₹)"], ...report.categories, [], transactionHeaders, ...report.transactions,
  ];
  return "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
}
