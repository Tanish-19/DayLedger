"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./ui/button";

export type ActionResult = { ok?: boolean; message?: string; id?: string; redirect?: string; url?: string };
export async function submitAction(data: FormData): Promise<ActionResult> {
  const response = await fetch("/api/actions", { method: "POST", body: data });
  const result: ActionResult = await response.json().catch(() => ({}));
  return response.ok ? result : { message: result.message || (response.status === 413 ? "The file is too large." : "The submission failed. Try again.") };
}

export function ActionForm({ intent, fields, children, label = "Save changes", confirm, className, reset, danger, onSuccess, freshId }: {
  intent: string; fields?: Record<string, string>; children?: ReactNode; label?: string; confirm?: string;
  className?: string; reset?: boolean; freshId?: boolean; danger?: boolean; onSuccess?: (result: ActionResult) => void;
}) {
  const router = useRouter();
  const busy = useRef(false);
  const draftId = useRef("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<ActionResult>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || (confirm && !window.confirm(confirm))) return;
    const form = event.currentTarget;
    const payload = new FormData(form);
    if (freshId) {
      draftId.current ||= crypto.randomUUID();
      payload.set("id", draftId.current);
    }
    busy.current = true;
    setPending(true);
    setStatus(undefined);
    try {
      const result = await submitAction(payload);
      setStatus(result);
      if (result.redirect) {
        window.location.assign(result.redirect);
        return;
      }
      if (result.ok) {
        draftId.current = "";
        if (reset) form.reset();
        onSuccess?.(result);
        router.refresh();
      }
    } catch {
      setStatus({ message: "Connection lost. Your form is still here. Reconnect and try again." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return <form className={className || "action-form"} onSubmit={submit} method="post">
    <input type="hidden" name="intent" value={intent} />
    {Object.entries(fields ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    {children}
    <Button disabled={pending} type="submit" variant={danger ? "danger" : "default"}>{pending ? "Saving…" : label}</Button>
    {status?.message && <small className={status.ok ? "form-success" : "form-error"} role={status.ok ? "status" : "alert"}>{status.message}</small>}
  </form>;
}
