import Link from "next/link";
import { CalendarDays, ChartNoAxesCombined, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function Home() {
  return <main className="landing"><header><Brand /><Button variant="outline" asChild><Link href="/login">Admin sign in</Link></Button></header>
    <section className="landing-hero"><span className="eyebrow">PERSONAL EXPENSE TRACKER</span><h1>Your daily expenses,<br />in one place.</h1><p>Track what you spend, see what’s left, and share a private view with your family.</p><Button asChild><Link href="/admin">Open my ledger</Link></Button></section>
    <div className="landing-grid"><section><CalendarDays /><h2>Daily spending</h2><p>Record expenses and see each day’s total on the calendar.</p></section><section><ChartNoAxesCombined /><h2>Budgets and balance</h2><p>Follow your monthly budget and the funds you actually have available.</p></section><section><ShieldCheck /><h2>Private family access</h2><p>Family members can open the private link you share with them.</p></section></div>
  </main>;
}
