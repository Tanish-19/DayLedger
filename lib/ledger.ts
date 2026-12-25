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

export async function loadLedger(db: SupabaseClient<Database>, owner: string, admin: boolean, reconcile = admin): Promise<Ledger> {
  if (reconcile) {
    const elevated = service();
    checked(await elevated.rpc("provision_ledger", { p_owner: owner }));
    checked(await elevated.rpc("reconcile_recurring", { p_owner: owner }));
  }
  const [profile, settings, expenses, income, categories, budgets, categoryBudgets, recurring, occurrences, receipts] = await Promise.all([
    db.from("profiles").select("*").eq("owner_id", owner).single(),
    db.from("user_settings").select("*").eq("owner_id", owner).single(),
    allRows((from, to) => db.from("expenses").select("*").eq("owner_id", owner).order("spent_on", { ascending: false }).order("spent_at", { ascending: false }).order("id").range(from, to)),
    allRows((from, to) => db.from("income_transactions").select("*").eq("owner_id", owner).order("received_on", { ascending: false }).order("id").range(from, to)),
    allRows((from, to) => db.from("categories").select("*").eq("owner_id", owner).order("name").order("id").range(from, to)),
    allRows((from, to) => db.from("budgets").select("*").eq("owner_id", owner).order("month").range(from, to)),
    allRows((from, to) => db.from("category_budgets").select("*").eq("owner_id", owner).order("month").order("category_id").range(from, to)),
    allRows((from, to) => db.from("recurring_expenses").select("*").eq("owner_id", owner).order("id").range(from, to)),
    allRows((from, to) => db.from("recurring_expense_occurrences").select("*").eq("owner_id", owner).order("recurring_id").order("occurs_on").range(from, to)),
    allRows((from, to) => db.from("receipts").select("expense_id, filename, mime_type").eq("owner_id", owner).order("expense_id").range(from, to)),
  ]);
  const p = checked(profile);
  const s = checked(settings);
  if (!p || !s) throw new Error("DayLedger setup is incomplete.");
  return { profile: p, settings: s, expenses, income, categories, budgets, categoryBudgets, recurring, occurrences, receipts };
}
export async function loadTemplates(db: SupabaseClient<Database>, owner: string) {
  return allRows((from, to) => db.from("expense_templates").select("*").eq("owner_id", owner).order("position").order("id").range(from, to));
}
