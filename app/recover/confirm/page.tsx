import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RECOVERY_COOKIE } from "@/lib/access";
import { AuthPanel } from "@/components/auth-panel";
import { ActionForm } from "@/components/action-form";

export default async function ConfirmRecovery() {
  if (!(await cookies()).has(RECOVERY_COOKIE)) redirect("/recover?expired=1");
  return <AuthPanel title="Continue password reset"><p className="muted">Confirm to open the form for your new DayLedger password.</p>
    <ActionForm intent="recover-confirm" label="Continue to password reset" />
  </AuthPanel>;
}
