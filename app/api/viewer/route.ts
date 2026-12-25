import { NextResponse } from "next/server";
import { rateAllowed, sameOrigin, validateViewer, VIEW_COOKIE, viewerCookieOptions } from "@/lib/access";
import { config, configured } from "@/lib/env";

export async function POST(request: Request) {
  if (!configured()) return NextResponse.json({ message: "DayLedger setup is incomplete." }, { status: 503 });
  if (!sameOrigin(request)) return NextResponse.json({ message: "Request origin was rejected." }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ message: "Invalid viewing request." }, { status: 415 });
  }
  try {
    if (!await rateAllowed("viewer", 35, 900)) {
      return NextResponse.json({ message: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
    }
    const body = await request.json().catch(() => null);
    const access = await validateViewer(body?.token);
    if (!access) return NextResponse.json({ message: "This viewing link is invalid or has been revoked." }, { status: 404 });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(VIEW_COOKIE, body.token, { ...viewerCookieOptions, secure: config().origin.startsWith("https:") });
    return response;
  } catch {
    return NextResponse.json({ message: "The viewer is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
