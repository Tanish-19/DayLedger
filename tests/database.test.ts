import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const owner = "7d987ae6-99f2-4b97-adab-f4bc2c328c10";
const stranger = "d63092d3-517f-4f6b-a456-fe9e4c44cf4d";
let category: string;
let expense: string;
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    insert into auth.users values ('${owner}'), ('${stranger}');
  `);
  await db.exec(await readFile("supabase/migrations/202612250001_ledger.sql", "utf8"));
  await db.exec(`set role service_role; select public.provision_ledger('${owner}'); reset role;`);
  const result = await db.query<{ id: string }>("select id from public.categories where owner_id = $1 and name = 'Food'", [owner]);
  category = result.rows[0].id;
});
afterAll(async () => { await db?.close(); });

async function authAs(id: string) {
  await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub', '${id}', false);`);
}

describe("Supabase schema and RLS", () => {
  it("allows the admin to add, edit and delete expenses; retries keep one record", async () => {
    await authAs(owner);
    const values = [owner, 3000, category];
    const create = "insert into public.expenses(owner_id, name, amount_paise, category_id, spent_on, spent_at, payment_method, request_id) values ($1,'Breakfast',$2,$3,'2027-01-05','10:30','Cash','95f6b003-a18a-46d7-b144-82cf02635074') on conflict (owner_id, request_id) do nothing returning id";
    expense = (await db.query<{ id: string }>(create, values)).rows[0].id;
    expect((await db.query(create, values)).rows).toHaveLength(0);
    expect((await db.query("update public.expenses set amount_paise = 4500 where id = $1 returning amount_paise", [expense])).rows).toEqual([{ amount_paise: 4500 }]);
    await expect(db.query("update public.expenses set amount_paise = -1 where id = $1", [expense])).rejects.toThrow();
    const deleted = await db.query("delete from public.expenses where id = $1 returning id", [expense]);
    expect(deleted.rows).toEqual([{ id: expense }]);
  });

  it("gives viewers and anonymous API callers no financial writes or token access", async () => {
    await db.exec("reset role; set role anon");
    for (const table of ["expenses", "income_transactions", "budgets", "receipts", "viewer_tokens", "user_settings", "categories", "recurring_expenses", "expense_templates"]) {
      await expect(db.query("select * from public." + table)).rejects.toThrow(/permission denied/i);
      await expect(db.query("delete from public." + table)).rejects.toThrow(/permission denied/i);
    }
    await expect(db.query("select public.reconcile_recurring($1)", [owner])).rejects.toThrow(/permission denied/i);
    await authAs(stranger);
    expect((await db.query("select * from public.categories")).rows).toEqual([]);
    await expect(db.query("insert into public.profiles(owner_id) values ($1)", [stranger])).rejects.toThrow(/permission denied/i);
    await expect(db.query("insert into public.categories(owner_id, name, icon) values ($1,'Wrong','food')", [owner])).rejects.toThrow(/row-level security/i);
    await expect(db.query("insert into public.categories(owner_id, name, icon) values ($1,'Wrong','food')", [stranger])).rejects.toThrow(/foreign key/i);
  });

  it("stores a hash for a single active link and supports rotation and revocation", async () => {
    await db.exec("reset role; set role service_role");
    const hash = "a".repeat(64);
    const rotated = "b".repeat(64);
    await db.query("insert into public.viewer_tokens(owner_id,token_hash) values ($1,$2)", [owner, hash]);
    await expect(db.query("insert into public.viewer_tokens(owner_id,token_hash) values ($1,$2)", [owner, rotated])).rejects.toThrow(/duplicate/i);
    await db.query("update public.viewer_tokens set token_hash=$2 where owner_id=$1", [owner, rotated]);
    expect((await db.query("select owner_id from public.viewer_tokens where token_hash=$1", [hash])).rows).toEqual([]);
    expect((await db.query("select owner_id from public.viewer_tokens where token_hash=$1", [rotated])).rows).toEqual([{ owner_id: owner }]);
    await db.query("delete from public.viewer_tokens where owner_id=$1", [owner]);
    expect((await db.query("select * from public.viewer_tokens")).rows).toEqual([]);
  });

  it("reconciles once, including monthly anchors and deleted recorded expenses", async () => {
    await db.exec("reset role; set role service_role");
    await db.query("insert into public.recurring_expenses(owner_id,name,amount_paise,category_id,payment_method,starts_on,ends_on,period,interval_count) values ($1,'Rent',100,$2,'UPI','2025-01-31','2025-03-31','month',1)", [owner, category]);
    expect((await db.query("select public.reconcile_recurring($1) as generated", [owner])).rows).toEqual([{ generated: 3 }]);
    expect((await db.query("select spent_on::text from public.expenses where generated order by spent_on")).rows).toEqual([
      { spent_on: "2025-01-31" }, { spent_on: "2025-02-28" }, { spent_on: "2025-03-31" },
    ]);
    await db.query("delete from public.expenses where generated");
    expect((await db.query("select public.reconcile_recurring($1) as generated", [owner])).rows).toEqual([{ generated: 0 }]);
  });

  it("links an exact manual expense once without creating another charge", async () => {
    await db.exec("reset role; set role service_role");
    await db.query("insert into public.recurring_expenses(owner_id,name,amount_paise,category_id,payment_method,starts_on,ends_on,period,interval_count) values ($1,'Train pass',1000,$2,'UPI','2025-02-05','2025-02-05','day',1)", [owner, category]);
    await db.query("insert into public.expenses(owner_id,name,amount_paise,category_id,payment_method,spent_on,spent_at) values ($1,'Train Pass',1000,$2,'UPI','2025-02-05','09:13')", [owner, category]);
    expect((await db.query("select public.reconcile_recurring($1) as generated", [owner])).rows).toEqual([{ generated: 0 }]);
    expect((await db.query("select amount_paise, occurs_on::text, spent_at::text, generated from public.expenses where lower(name)='train pass'")).rows)
      .toEqual([{ amount_paise: 1000, occurs_on: "2025-02-05", spent_at: "09:13:00", generated: false }]);
  });

  it("keeps storage bucket private and receipt metadata owner-scoped", async () => {
    await db.exec("reset role");
    expect((await db.query("select public, file_size_limit from storage.buckets where id = 'receipts'")).rows).toEqual([{ public: false, file_size_limit: 4000000 }]);
    await authAs(owner);
    const created = await db.query<{ id: string }>("insert into public.expenses(owner_id, name, amount_paise, category_id, spent_on, spent_at, payment_method) values ($1,'Test',100,$2,'2027-01-01','12:00','UPI') returning id", [owner, category]);
    expense = created.rows[0].id;
    const filepath = owner + "/" + expense + "/sample.pdf";
    await db.query("insert into public.receipts values ($1,$2,$3,'Test.pdf','application/pdf')", [owner, expense, filepath]);
    await authAs(stranger);
    expect((await db.query("select * from public.receipts")).rows).toEqual([]);
    await db.exec("reset role; set role service_role");
    expect((await db.query("select object_path from public.receipts where owner_id=$1 and expense_id=$2", [owner, expense])).rows).toEqual([{ object_path: filepath }]);
  });
});
