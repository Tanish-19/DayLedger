import { describe, expect, it } from "vitest";
import { calendarDays, kolkataNow, monthEnd } from "@/lib/dates";
import { availableBalance, budgetThreshold, money, monthSummary, occurrenceDates, roundedRatio, totalsBy } from "@/lib/finance";
import type { Expense, Income, Recurring } from "@/lib/model";
import { csvCell } from "@/lib/report";
import { amount, expense, opening, recurring } from "@/lib/validation";

function purchase(spent_on: string, amount_paise: number, generated = false): Expense {
  return { id: spent_on, owner_id: "admin", name: "Lunch", amount_paise, category_id: "food", payment_method: "UPI",
    spent_on, spent_at: "12:30", notes: "", request_id: spent_on, recurring_id: generated ? "rent" : null,
    occurs_on: generated ? spent_on : null, generated, created_at: "", updated_at: "" };
}
const rent: Recurring = {
  id: "rent", owner_id: "admin", name: "Rent", amount_paise: 50000, category_id: "home", payment_method: "UPI",
  starts_on: "2027-01-31", ends_on: null, period: "month", interval_count: 1, enabled: true,
};
const received: Income = { id: "income", owner_id: "admin", received_on: "2027-01-02", amount_paise: 150000, source: "Stipend", notes: "", created_at: "" };
const summary = {
  month: "2027-02", today: "2027-02-10", expenses: [purchase("2027-01-31", 50000, true), purchase("2027-02-01", 20000)],
  income: [received], opening: 20000, budget: 90000, recurring: [rent], occurrences: [],
};

describe("financial calculations", () => {
  it("keeps carry-forward, earned funds and spending budgets separate", () => {
    expect(availableBalance(20000, summary.expenses, [received], "2027-02-10")).toBe(100000);
    expect(monthSummary(summary)).toMatchObject({ spent: 20000, received: 0, balance: 100000, remaining: 70000 });
  });
  it("includes no-spend days and reserves upcoming recurring commitments", () => {
    expect(monthSummary(summary)).toMatchObject({
      dailyAverage: 2000, daysElapsed: 10, daysLeft: 18, committed: 50000,
      limit: 1111, projectedSpend: 106000, projectedBalance: 14000, balanceDays: 50,
    });
    const reconciled = { ...summary, occurrences: [{ owner_id: "admin", recurring_id: "rent", occurs_on: "2027-02-28" }] };
    expect(monthSummary(reconciled).committed).toBe(0);
    const recordedFuture = purchase("2027-02-28", 50000, true);
    expect(monthSummary({ ...reconciled, expenses: [...summary.expenses, recordedFuture] }).committed).toBe(50000);
  });
  it("handles early months, zero and negative funds and month-end", () => {
    expect(monthSummary({ ...summary, today: "2027-02-01" }).projectedSpend).toBeNull();
    expect(monthSummary({ ...summary, today: "2027-02-28", recurring: [] })).toMatchObject({ daysLeft: 0, limit: null, projectedSpend: 20000 });
    expect(monthSummary({ ...summary, expenses: [], income: [], opening: -100 })).toMatchObject({ balanceDays: 0, limit: 0 });
    expect(monthSummary({ ...summary, expenses: [], recurring: [] })).toMatchObject({ dailyAverage: 0, balanceDays: null, projectedSpend: 0 });
  });
  it("uses exact paise and integer budget thresholds", () => {
    expect(roundedRatio(101, 1, 2)).toBe(51);
    expect(money(123456789)).toBe("₹12,34,567.89");
    expect([749, 750, 899, 900, 999, 1000].map(value => budgetThreshold(value, 1000))).toEqual([null, 75, 75, 90, 90, 100]);
  });
});

describe("calendar and recurrence", () => {
  it("crosses midnight at 18:30 UTC and builds Monday-first weeks", () => {
    expect(kolkataNow(new Date("2027-01-04T18:29:59Z"))).toEqual({ date: "2027-01-04", time: "23:59" });
    expect(kolkataNow(new Date("2027-01-04T18:30:00Z"))).toEqual({ date: "2027-01-05", time: "00:00" });
    expect(calendarDays("2027-01").at(0)).toBe("2026-12-28");
    expect(calendarDays("2027-01").at(-1)).toBe("2027-01-31");
    expect(monthEnd("2028-02")).toBe("2028-02-29");
    expect(totalsBy([purchase("2027-01-05", 3000), purchase("2027-01-05", 25000)], row => row.spent_on).get("2027-01-05")).toBe(28000);
  });
  it("clamps monthly anchors, respects end dates and supports custom intervals", () => {
    expect(occurrenceDates(rent, "2027-02-01", "2027-03-31")).toEqual(["2027-02-28", "2027-03-31"]);
    expect(occurrenceDates({ ...rent, period: "week", interval_count: 2, ends_on: "2027-02-26" }, "2027-02-01", "2027-03-31")).toEqual(["2027-02-14"]);
    expect(occurrenceDates({ ...rent, enabled: false }, "2027-02-01", "2027-03-31")).toEqual([]);
  });
});

describe("input validation and export", () => {
  it("parses exact amounts and rejects invalid dates, amounts and schedules", () => {
    expect(amount.parse("19.09")).toBe(1909);
    expect(opening.parse("-1.02")).toBe(-102);
    expect(amount.safeParse("2.001").success).toBe(false);
    expect(amount.safeParse("0").success).toBe(false);
    expect(expense.safeParse({ spent_on: "2027-02-29", amount_paise: "-1" }).success).toBe(false);
    expect(recurring.safeParse({ interval_count: 0 }).success).toBe(false);
  });
  it("quotes CSV fields and prevents formula interpretation", () => {
    expect(csvCell('Formula "example"')).toBe('"Formula ""example"""');
    expect(csvCell("  =SUM(A1:A2)")).toBe('"\'  =SUM(A1:A2)"');
    expect(csvCell("\tvalue")).toBe('"\'\tvalue"');
    expect(csvCell("＋1+1")).toBe('"\'＋1+1"');
  });
});
