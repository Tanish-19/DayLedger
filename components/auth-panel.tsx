import Link from "next/link";
import { Brand } from "./brand";

export function AuthPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="auth-page"><Link href="/" aria-label="DayLedger home"><Brand /></Link><section className="panel auth-card"><h1>{title}</h1>{children}</section></main>;
}
