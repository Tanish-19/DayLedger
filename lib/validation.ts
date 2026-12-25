import { z } from "zod";
import { validDay, validMonth } from "./dates";
import { categoryIcons, payments } from "./model";

export const uuid = z.uuid();
export const day = z.string().refine(validDay, "Enter a valid date.");
export const month = z.string().refine(validMonth, "Enter a valid month.");
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time.");
export const token = z.string().length(43).regex(/^[A-Za-z0-9_-]+$/);
export const notes = z.string().trim().max(1000);
export const shortText = z.string().trim().min(1).max(100);
export const password = z.string().min(12).max(72).refine(value => new TextEncoder().encode(value).length <= 72, "Use 72 bytes or fewer.");
export const email = z.email().trim().toLowerCase().max(254);
const currency = z.string().trim()
  .regex(/^-?\d{1,8}(?:\.\d{1,2})?$/, "Enter rupees with up to two decimal places.")
  .transform(value => {
    const [whole, fraction = ""] = value.replace(/^-/, "").split(".");
    return (Number(whole) * 100 + Number(fraction.padEnd(2, "0"))) * (value.startsWith("-") ? -1 : 1);
  });
export const opening = currency.pipe(z.number().int().min(-1_000_000_000).max(1_000_000_000));
export const amount = currency.pipe(z.number().int().min(1, "Amount must be greater than zero.").max(1_000_000_000));
const expenseFields = {
  name: shortText, amount_paise: amount, category_id: uuid, payment_method: z.enum(payments),
};
export const expense = z.object({ ...expenseFields, spent_on: day, spent_at: time, notes, request_id: uuid });
export const income = z.object({ source: shortText, amount_paise: amount, received_on: day, notes });
export const category = z.object({ name: shortText.max(60), icon: z.enum(categoryIcons) });
export const template = z.object({ ...expenseFields, position: z.coerce.number().int().min(0).max(100000) });
export const recurring = z.object({
  ...expenseFields, starts_on: day, ends_on: z.union([day, z.literal("").transform(() => null)]),
  period: z.enum(["day", "week", "month"]), interval_count: z.coerce.number().int().min(1).max(365),
  enabled: z.enum(["yes", "no"]).transform(value => value === "yes"),
}).refine(rule => !rule.ends_on || rule.ends_on >= rule.starts_on, "End date must be on or after the start date.");
