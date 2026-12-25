import Link from "next/link";
import { AuthPanel } from "@/components/auth-panel";

export default function Setup() {
  return <AuthPanel title="DayLedger setup"><p>Connect Supabase and finish the environment setup to open your ledger. The project README has the database, authentication and deployment steps.</p><Link href="/" className="text-link">Return home</Link></AuthPanel>;
}
