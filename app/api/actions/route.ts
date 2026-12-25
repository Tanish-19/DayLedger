import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminAccess, hashToken, newToken, RECOVERY_COOKIE, rateAllowed, sameOrigin, service, sessionClient } from "@/lib/access";
import { config, configured } from "@/lib/env";
import { readReceipt, removeObject, uploadReceipt } from "@/lib/receipts";
import * as v from "@/lib/validation";

class ActionError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value);
  if (!result.success) throw new ActionError(result.error.issues[0]?.message ?? "Check the submitted details.");
  return result.data;
}

function check(result: { error: { code?: string } | null }, message = "The change could not be saved. Try again.") {
  if (result.error?.code === "23503") throw new ActionError("This record is in use, or a related record no longer exists.", 409);
  if (result.error?.code === "23505") throw new ActionError("A record with these details already exists.", 409);
  if (result.error) throw new ActionError(message, 502);
}
const ok = (message: string, fields = {}) => NextResponse.json({ ok: true, message, ...fields });
const loginInput = z.object({ email: v.email, password: z.string().min(1).max(256) });
const storedBudget = z.object({ month: v.month, amount_paise: v.amount });
const idInput = z.union([z.literal(""), v.uuid]);

export async function POST(request: Request) {
  try {
    if (!configured()) throw new ActionError("DayLedger setup is incomplete.", 503);
    if (!sameOrigin(request)) throw new ActionError("Request origin was rejected.", 403);
    const length = Number(request.headers.get("content-length"));
    if (length > 4_150_000) throw new ActionError("Receipts must be smaller than 4 MB.", 413);

    const form = await request.formData().catch(() => { throw new ActionError("Invalid submission."); });
    const fields = Object.fromEntries(form);
    const intent = form.get("intent");
    if (intent === "login") {
      const values = parse(loginInput, fields);
      if (!await rateAllowed("login-ip", 25, 900) || !await rateAllowed("login-account", 10, 900, values.email)) {
        throw new ActionError("Too many attempts. Try again in 15 minutes.", 429);
      }
      const db = await sessionClient();
      const { data, error } = await db.auth.signInWithPassword(values);
      if (error || data.user.id !== config().adminId) {
        if (data.session) await db.auth.signOut({ scope: "local" });
        throw new ActionError("The email or password is incorrect.", 401);
      }
      return ok("Signed in.", { redirect: "/admin" });
    }
    if (intent === "recover") {
      const email = parse(v.email, fields.email);
      if (!await rateAllowed("recover-ip", 8, 3600) || !await rateAllowed("recover-account", 3, 3600, email)) {
        throw new ActionError("Too many requests. Try again in an hour.", 429);
      }
      const db = await sessionClient();
      await db.auth.resetPasswordForEmail(email, { redirectTo: config().origin + "/auth/confirm" });
      return ok("If the address belongs to your account, you’ll receive a password reset link.");
    }

    if (intent === "recover-confirm") {
      if (!await rateAllowed("recover-confirm", 12, 900)) throw new ActionError("Too many attempts. Try again in 15 minutes.", 429);
      const jar = await cookies();
      const pending = jar.get(RECOVERY_COOKIE)?.value ?? "";
      const [kind, value] = pending.split(":");
      if (!value || (kind !== "token" && kind !== "code")) throw new ActionError("Open the link in your recovery email.");
      const db = await sessionClient();
      const result = kind === "token" ? await db.auth.verifyOtp({ type: "recovery", token_hash: value }) : await db.auth.exchangeCodeForSession(value);
      jar.delete(RECOVERY_COOKIE);
      if (result.error || result.data.user?.id !== config().adminId) {
        if (result.data.session) await db.auth.signOut({ scope: "local" });
        return ok("This reset link expired.", { redirect: "/recover?expired=1" });
      }
      return ok("Recovery confirmed.", { redirect: "/reset-password" });
    }

    const access = await adminAccess();
    if (!access) throw new ActionError("Admin sign-in is required.", 401);
    const { owner, db } = access;
    const owner_id = owner;
    if (intent === "logout") {
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) throw new ActionError("Could not sign out. Try again.", 502);
      return ok("Signed out.", { redirect: "/login" });
    }
    if (intent === "password") {
      if (!await rateAllowed("password", 6, 3600, owner)) throw new ActionError("Too many requests. Try again in an hour.", 429);
      const password = parse(v.password, fields.password);
      if (fields.confirm !== password) throw new ActionError("The passwords do not match.");
      const { error } = await db.auth.updateUser({ password });
      if (error) throw new ActionError("Password could not be changed. Request a fresh reset link if needed.");
      return ok("Password updated.", { redirect: "/admin/settings" });
    }
    check(await service().rpc("provision_ledger", { p_owner: owner }));

    switch (intent) {
      case "expense": {
        const values = parse(v.expense, fields);
        const id = parse(idInput, fields.id ?? "");
        const result = id
          ? await db.from("expenses").update(values).eq("owner_id", owner).eq("id", id).select("id").maybeSingle()
          : await db.from("expenses").upsert({ ...values, owner_id }, { onConflict: "owner_id,request_id", ignoreDuplicates: true }).select("id").maybeSingle();
        check(result);
        let saved = result.data?.id;
        if (!saved && !id) {
          const existing = await db.from("expenses").select("id").eq("owner_id", owner).eq("request_id", values.request_id).maybeSingle();
          check(existing);
          saved = existing.data?.id;
        }
        if (!saved) throw new ActionError("Expense no longer exists.", 404);
        return ok("Expense saved.", { id: saved });
      }
      case "expense-delete": {
        const id = parse(v.uuid, fields.id);
        const receipt = await db.from("receipts").select("object_path").eq("owner_id", owner).eq("expense_id", id).maybeSingle();
        check(receipt);
        check(await db.from("expenses").delete().eq("owner_id", owner).eq("id", id));
        const removed = !receipt.data || await removeObject(receipt.data.object_path);
        return ok(removed ? "Expense deleted." : "Expense deleted. Storage cleanup is pending.");
      }
      case "receipt": {
        const id = parse(v.uuid, fields.id);
        const file = form.get("file");
        const verified = file instanceof File && await readReceipt(file);
        if (!verified || !(file instanceof File)) throw new ActionError("Choose a valid JPG, PNG, WebP or PDF under 4 MB.");
        const before = await db.from("receipts").select("object_path").eq("owner_id", owner).eq("expense_id", id).maybeSingle();
        check(before);
        const saved = await uploadReceipt(owner, id, file, verified);
        if (!saved) throw new ActionError("Receipt upload failed. Try again.", 502);
        const result = before.data
          ? await db.from("receipts").update(saved).eq("owner_id", owner).eq("expense_id", id).eq("object_path", before.data.object_path).select("expense_id").maybeSingle()
          : await db.from("receipts").insert(saved).select("expense_id").maybeSingle();
        if (!result.data || result.error) {
          await removeObject(saved.object_path);
          throw new ActionError("The expense or receipt changed while uploading. Reload and try again.", 409);
        }
        const removed = !before.data || await removeObject(before.data.object_path);
        return ok(removed ? "Receipt saved." : "Receipt saved. Previous file cleanup is pending.");
      }
      case "receipt-delete": {
        const id = parse(v.uuid, fields.id);
        const result = await db.from("receipts").delete().eq("owner_id", owner).eq("expense_id", id).select("object_path").maybeSingle();
        check(result);
        const removed = !result.data || await removeObject(result.data.object_path);
        return ok(removed ? "Receipt removed." : "Receipt removed. Storage cleanup is pending.");
      }
      case "income": {
        const values = parse(v.income, fields);
        const id = parse(v.uuid, fields.id);
        check(await db.from("income_transactions").upsert({ ...values, id, owner_id }, { onConflict: "id" }));
        return ok("Money received saved.");
      }
      case "income-delete": {
        check(await db.from("income_transactions").delete().eq("owner_id", owner).eq("id", parse(v.uuid, fields.id)));
        return ok("Income record deleted.");
      }
      case "budget": {
        const values = parse(storedBudget, fields);
        check(await db.from("budgets").upsert({ ...values, month: values.month + "-01", owner_id }));
        return ok("Monthly budget saved.");
      }
      case "budget-delete": {
        const month = parse(v.month, fields.month);
        check(await db.from("budgets").delete().eq("owner_id", owner).eq("month", month + "-01"));
        return ok("Monthly budget and its category limits removed.");
      }
      case "category-budget": {
        const values = parse(storedBudget.extend({ category_id: v.uuid }), fields);
        check(await db.from("category_budgets").upsert({ ...values, month: values.month + "-01", owner_id }));
        return ok("Category budget saved.");
      }
      case "category-budget-delete": {
        const month = parse(v.month, fields.month);
        const category = parse(v.uuid, fields.category_id);
        check(await db.from("category_budgets").delete().eq("owner_id", owner).eq("month", month + "-01").eq("category_id", category));
        return ok("Category budget removed.");
      }
      case "profile": {
        const display_name = parse(z.string().trim().max(80), fields.display_name);
        check(await db.from("profiles").update({ display_name }).eq("owner_id", owner));
        return ok("Profile saved.");
      }
      case "opening": {
        const opening_paise = parse(v.opening, fields.opening_paise);
        check(await db.from("user_settings").update({ opening_paise }).eq("owner_id", owner));
        return ok("Opening balance saved.");
      }
      case "reminder": {
        const reminder_time = parse(z.union([v.time, z.literal("").transform(() => null)]), fields.reminder_time);
        check(await db.from("user_settings").update({ reminder_time }).eq("owner_id", owner));
        return ok("Reminder preference saved.");
      }
      case "category": {
        const id = parse(v.uuid, fields.id);
        check(await db.from("categories").upsert({ ...parse(v.category, fields), id, owner_id }));
        return ok("Category saved.");
      }
      case "category-delete": {
        check(await db.from("categories").delete().eq("owner_id", owner).eq("id", parse(v.uuid, fields.id)));
        return ok("Category deleted.");
      }
      case "template": {
        const id = parse(v.uuid, fields.id);
        check(await db.from("expense_templates").upsert({ ...parse(v.template, fields), id, owner_id }));
        return ok("Shortcut saved.");
      }
      case "template-delete": {
        check(await db.from("expense_templates").delete().eq("owner_id", owner).eq("id", parse(v.uuid, fields.id)));
        return ok("Shortcut deleted.");
      }
      case "recurring": {
        const id = parse(v.uuid, fields.id);
        check(await db.from("recurring_expenses").upsert({ ...parse(v.recurring, fields), id, owner_id }));
        return ok("Recurring expense saved.");
      }
      case "recurring-delete": {
        check(await db.from("recurring_expenses").delete().eq("owner_id", owner).eq("id", parse(v.uuid, fields.id)));
        return ok("Recurring schedule removed.");
      }
      case "viewer-renew": {
        if (!await rateAllowed("viewer-renew", 10, 3600, owner)) throw new ActionError("Too many changes. Try again in an hour.", 429);
        const token = newToken();
        check(await service().from("viewer_tokens").upsert({ owner_id, token_hash: hashToken(token), created_at: new Date().toISOString() }));
        return ok("Private link created.", { url: config().origin + "/view#" + token });
      }
      case "viewer-revoke": {
        check(await service().from("viewer_tokens").delete().eq("owner_id", owner));
        return ok("Private link revoked.");
      }
      default:
        throw new ActionError("Unknown operation.");
    }
  } catch (error) {
    if (error instanceof ActionError) return NextResponse.json({ message: error.message }, { status: error.status });
    return NextResponse.json({ message: "DayLedger is temporarily unavailable. Try again." }, { status: 503 });
  }
}
