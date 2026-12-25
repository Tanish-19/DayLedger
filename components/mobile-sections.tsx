import Link from "next/link";
import { ArrowDownLeft, FileText, Target } from "lucide-react";

export function MobileSections({ base }: { base: string }) {
  return <nav className="mobile-sections" aria-label="More ledger pages">
    <Link href={base + "/budget"} prefetch={false}><Target size={19} /> Budgets</Link>
    <Link href={base + "/income"} prefetch={false}><ArrowDownLeft size={19} /> Money received</Link>
    <Link href={base + "/reports"} prefetch={false}><FileText size={19} /> Reports</Link>
  </nav>;
}
