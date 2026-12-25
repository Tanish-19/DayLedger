import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { config, configured } from "./env";
import type { Database } from "./model";
import { token } from "./validation";

export const RECOVERY_COOKIE = "dayledger-recovery";
export const VIEW_COOKIE = "dayledger-view";
export const sessionMaxAge = 60 * 60 * 24 * 30;
export const authCookieOptions = {
  httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: sessionMaxAge,
};
export const viewerCookieOptions = {
  httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: sessionMaxAge,
};
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");

export function service() {
  const env = config();
  return createClient<Database>(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }) },
  });
}
export async function sessionClient() {
  const env = config();
  const jar = await cookies();
  return createServerClient<Database>(env.url, env.publicKey, {
    cookieOptions: { ...authCookieOptions, secure: env.origin.startsWith("https:") },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(changes) {
        try {
          for (const { name, value, options } of changes) jar.set(name, value, { ...options, maxAge: options.maxAge === 0 ? 0 : sessionMaxAge });
        } catch {
          // The proxy writes refreshed cookies for Server Component requests.
        }
      },
    },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }) },
  });
}
export async function adminAccess() {
  if (!configured()) return null;
  const db = await sessionClient();
  const { data } = await db.auth.getClaims();
  const owner = data?.claims.sub;
  return owner === config().adminId ? { owner, db, email: data?.claims.email } : null;
}
export async function validateViewer(value: unknown) {
  if (!configured() || !token.safeParse(value).success || typeof value !== "string") return null;
  const db = service();
  const { data, error } = await db.from("viewer_tokens").select("owner_id")
    .eq("owner_id", config().adminId).eq("token_hash", hashToken(value)).maybeSingle();
  if (error) throw new Error("Viewer access could not be checked.");
  return data ? { owner: data.owner_id, db } : null;
}
export async function viewerAccess() {
  return validateViewer((await cookies()).get(VIEW_COOKIE)?.value);
}
export function sameOrigin(request: Request) {
  return !["cross-site", "same-site"].includes(request.headers.get("sec-fetch-site") ?? "") &&
    request.headers.get("origin") === config().origin;
}
export async function rateAllowed(scope: string, limit: number, seconds: number, subject = "") {
  const requestHeaders = await headers();
  const identity = process.env.VERCEL
    ? requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
    : "local";
  const bucket = createHmac("sha256", config().rateSecret).update(JSON.stringify([scope, identity, subject])).digest("hex");
  const { data, error } = await service().rpc("hit_rate_limit", { p_bucket: bucket, p_limit: limit, p_window: seconds });
  if (error) throw new Error("Request limit could not be checked.");
  return data === true;
}
