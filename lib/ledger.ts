import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Ledger } from "./model";
import { service } from "./access";

export function checked<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw new Error("DayLedger could not load your records.");
  return result.data;
}
async function allRows<T>(load: (from: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const page = checked(await load(offset, offset + size - 1)) ?? [];
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

export type LedgerPart = Exclude<keyof Ledger, "profile" | "settings">;
type LedgerOptions = {
  parts: readonly LedgerPart[];
  expenseRange?: { from: string; to: string };
  reconcile?: boolean;
};

export async function loadLedger(db: SupabaseClient<Database>, owner: string, options: LedgerOptions): Promise<Ledger> {
  const { parts, expenseRange, reconcile = false } = options;
  const reconciled = reconcile
    ? service().rpc("reconcile_recurring", { p_owner: owner }).then(checked)
    : Promise.resolve();
  function read<T>(part: LedgerPart, load: () => Promise<T[]>) {
    return parts.includes(part) ? load() : Promise.resolve([]);
  }

  const [profile, settings, expenses, income, categories, budgets, categoryBudgets, recurring, occurrences, receipts] = await Promise.all([
    db.from("profiles").select("*").eq("owner_id", owner).maybeSingle(),
    db.from("user_settings").select("*").eq("owner_id", owner).maybeSingle(),
    read("expenses", async () => {
      await reconciled;
      return allRows((from, to) => {
        const query = db.from("expenses").select("*").eq("owner_id", owner);
        if (expenseRange) query.gte("spent_on", expenseRange.from).lte("spent_on", expenseRange.to);
        return query.order("spent_on", { ascending: false }).order("spent_at", { ascending: false }).order("id").range(from, to);
      });
    }),
    read("income", () => allRows((from, to) => db.from("income_transactions").select("*").eq("owner_id", owner).order("received_on", { ascending: false }).order("id").range(from, to))),
    read("categories", () => allRows((from, to) => db.from("categories").select("*").eq("owner_id", owner).order("name").order("id").range(from, to))),
    read("budgets", () => allRows((from, to) => db.from("budgets").select("*").eq("owner_id", owner).order("month").range(from, to))),
    read("categoryBudgets", () => allRows((from, to) => db.from("category_budgets").select("*").eq("owner_id", owner).order("month").order("category_id").range(from, to))),
    read("recurring", () => allRows((from, to) => db.from("recurring_expenses").select("*").eq("owner_id", owner).order("id").range(from, to))),
    read("occurrences", async () => {
      await reconciled;
      return allRows((from, to) => db.from("recurring_expense_occurrences").select("*").eq("owner_id", owner).order("recurring_id").order("occurs_on").range(from, to));
    }),
    read("receipts", () => allRows((from, to) => db.from("receipts").select("expense_id, filename, mime_type").eq("owner_id", owner).order("expense_id").range(from, to))),
    reconciled,
  ]);
  const p = checked(profile);
  const s = checked(settings);
  if ((!p || !s) && reconcile) {
    checked(await service().rpc("provision_ledger", { p_owner: owner }));
    return loadLedger(db, owner, { ...options, reconcile: false });
  }
  if (!p || !s) throw new Error("DayLedger setup is incomplete.");
  return { profile: p, settings: s, expenses, income, categories, budgets, categoryBudgets, recurring, occurrences, receipts };
}

export async function loadTemplates(db: SupabaseClient<Database>, owner: string) {
  return allRows((from, to) => db.from("expense_templates").select("*").eq("owner_id", owner).order("position").order("id").range(from, to));
}

export async function hasExpenseOn(db: SupabaseClient<Database>, owner: string, day: string) {
  const rows = checked(await db.from("expenses").select("id").eq("owner_id", owner).eq("spent_on", day).limit(1));
  return Boolean(rows?.length);
}
