import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { config as environment, configured } from "@/lib/env";
import { authCookieOptions, sessionMaxAge } from "@/lib/access";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!configured() || !request.cookies.getAll().some(cookie => cookie.name.startsWith("sb-"))) return response;
  if (request.nextUrl.searchParams.get("scope") === "viewer") return response;
  const env = environment();
  const client = createServerClient(env.url, env.publicKey, {
    cookieOptions: { ...authCookieOptions, secure: env.origin.startsWith("https:") },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes) {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes) response.cookies.set(name, value, { ...options, maxAge: options.maxAge === 0 ? 0 : sessionMaxAge });

      },
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = { matcher: ["/admin/:path*", "/api/actions", "/api/report", "/api/receipt"] };
