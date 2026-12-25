import Link from "next/link";
import { redirect } from "next/navigation";
import { adminAccess } from "@/lib/access";
import { configured } from "@/lib/env";
import { AuthPanel } from "@/components/auth-panel";
import { ActionForm } from "@/components/action-form";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (!configured()) redirect("/setup");
  if (await adminAccess()) redirect("/admin");
  return <AuthPanel title="Admin sign in"><p className="muted">Sign in to manage your expenses and budgets.</p>
    <ActionForm intent="login" label="Sign in"><label>Email<input name="email" type="email" autoComplete="username" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label></ActionForm>
    <Link className="text-link" href="/recover">Forgot your password?</Link>
  </AuthPanel>;
}
