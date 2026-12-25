import { createClient } from "@supabase/supabase-js";

const {
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DAYLEDGER_ADMIN_ID, APP_URL, DAYLEDGER_DEV_SEED,
} = process.env;
const safeHosts = ["localhost", "127.0.0.1", "[::1]"];
if (DAYLEDGER_DEV_SEED !== "yes" || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !DAYLEDGER_ADMIN_ID ||
    !APP_URL || !safeHosts.includes(new URL(APP_URL).hostname) || process.env.VERCEL) {
  throw new Error("Use a dedicated development Supabase project with a local APP_URL and DAYLEDGER_DEV_SEED=yes.");
}
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const owner_id = DAYLEDGER_ADMIN_ID;
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
const month = today.slice(0, 7) + "-01";
function checked(result) {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
checked(await db.rpc("provision_ledger", { p_owner: owner_id }));
const categories = checked(await db.from("categories").select("id,name").eq("owner_id", owner_id));
const entries = [
  ["Breakfast", 3000, "Food", "Cash", "08:00", "300726b0-482a-4b17-8c43-900f10bac955"],
  ["Local train", 2000, "Transport", "UPI", "09:30", "cfac4171-7871-4272-90cc-241a581d1a20"],
  ["Lunch", 10000, "Food", "UPI", "12:30", "7adab435-a3a0-445e-b0fc-f67e13b4d3c3"],
];
checked(await db.from("expenses").upsert(entries.map(([name, amount_paise, category, payment_method, spent_at, request_id]) => ({
  owner_id, name, amount_paise, category_id: categories.find(item => item.name === category)?.id,
  spent_on: today, spent_at, payment_method, request_id, notes: "Development seed",
})), { onConflict: "owner_id,request_id", ignoreDuplicates: true }));
checked(await db.from("income_transactions").upsert({
  owner_id, id: "a6ce2966-8767-4194-b75d-4188d56ea5a7", amount_paise: 1000000,
  source: "Development stipend", received_on: today, notes: "Development seed",
}, { onConflict: "id", ignoreDuplicates: true }));
checked(await db.from("budgets").upsert({ owner_id, month, amount_paise: 850000 }, { onConflict: "owner_id,month", ignoreDuplicates: true }));
console.log("Development records inserted. Existing seed records and budgets were retained.");
