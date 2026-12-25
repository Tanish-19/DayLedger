import { monthEnd, monthOf, monthStart, validDay, validMonth } from "./dates";

export type Query = Record<string, string | string[] | undefined>;
export const queryValue = (query: Query, name: string) => typeof query[name] === "string" ? query[name] : undefined;
export function selectedMonth(query: Query, today: string) {
  const value = queryValue(query, "month") ?? "";
  return validMonth(value) ? value : monthOf(today);
}
export function selectedRange(query: Query, month: string, through?: string) {
  const start = monthStart(month);
  const end = monthEnd(month);
  const fromValue = queryValue(query, "from") ?? "";
  const toValue = queryValue(query, "to") ?? "";
  const from = validDay(fromValue) ? fromValue : start;
  const to = validDay(toValue) ? toValue : (through && through >= start && through < end ? through : end);
  return { from, to, invalid: to < from };
}
