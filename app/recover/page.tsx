import Link from "next/link";
import { redirect } from "next/navigation";
import { configured } from "@/lib/env";
import { AuthPanel } from "@/components/auth-panel";
import { ActionForm } from "@/components/action-form";

export const dynamic = "force-dynamic";

export default async function Recover({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  if (!configured()) redirect("/setup");
  const query = await searchParams;
  return <AuthPanel title="Reset your password"><p className={query.expired ? "form-error" : "muted"}>{query.expired ? "This reset link expired. Request a new one." : "We’ll send a recovery link to your admin email."}</p>
    <ActionForm intent="recover" label="Send reset link"><label>Email<input name="email" type="email" autoComplete="email" required /></label></ActionForm>
    <Link className="text-link" href="/login">Return to sign in</Link>
  </AuthPanel>;
}
