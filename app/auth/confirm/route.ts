import { NextResponse } from "next/server";
import { RECOVERY_COOKIE } from "@/lib/access";
import { config, configured } from "@/lib/env";

export async function GET(request: Request) {
  if (!configured()) return NextResponse.redirect(new URL("/setup", request.url));
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const code = url.searchParams.get("code");
  const candidate = tokenHash ? "token:" + tokenHash : code ? "code:" + code : "";
  const { origin } = config();
  if (!/^(token|code):[A-Za-z0-9_-]{12,512}$/.test(candidate)) {
    return NextResponse.redirect(origin + "/recover?expired=1");
  }
  const response = NextResponse.redirect(origin + "/recover/confirm");
  response.cookies.set(RECOVERY_COOKIE, candidate, {
    httpOnly: true, sameSite: "lax", secure: origin.startsWith("https:"), maxAge: 600, path: "/",
  });
  return response;
}
