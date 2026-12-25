"use client";

import Link from "next/link";
import { AuthPanel } from "@/components/auth-panel";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <AuthPanel title="DayLedger is temporarily unavailable"><p className="muted">We couldn’t load this page. Check your connection and try again.</p><div className="button-row"><Button onClick={reset}>Try again</Button><Button asChild variant="outline"><Link href="/">Home</Link></Button></div></AuthPanel>;
}
