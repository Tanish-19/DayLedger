import { redirect } from "next/navigation";
import { adminAccess } from "@/lib/access";
import { AuthPanel } from "@/components/auth-panel";
import { ActionForm } from "@/components/action-form";

export const dynamic = "force-dynamic";

export default async function ResetPassword() {
  if (!await adminAccess()) redirect("/recover");
  return <AuthPanel title="Set a new password"><p className="muted">Use at least 12 characters.</p>
    <ActionForm intent="password" label="Update password"><label>New password<input name="password" type="password" minLength={12} maxLength={72} autoComplete="new-password" required /></label><label>Confirm password<input name="confirm" type="password" minLength={12} maxLength={72} autoComplete="new-password" required /></label></ActionForm>
  </AuthPanel>;
}
