import "server-only";

export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.DAYLEDGER_ADMIN_ID &&
    process.env.APP_URL && (process.env.RATE_LIMIT_SECRET?.length ?? 0) >= 32);
}
export function config() {
  if (!configured()) throw new Error("DayLedger has not been configured.");
  return {
    url: process.env.SUPABASE_URL!,
    publicKey: process.env.SUPABASE_PUBLISHABLE_KEY!,
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
    adminId: process.env.DAYLEDGER_ADMIN_ID!,
    origin: new URL(process.env.APP_URL!).origin,
    rateSecret: process.env.RATE_LIMIT_SECRET!,
  };
}
