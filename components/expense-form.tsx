"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Plus, X, Paperclip, Pencil, Zap } from "lucide-react";
import { kolkataNow } from "@/lib/dates";
import { money } from "@/lib/finance";
import type { Category, Expense, Template } from "@/lib/model";
import { payments } from "@/lib/model";
import { submitAction } from "./action-form";
import { Button } from "./ui/button";

async function compress(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < 750_000 || file.size > 25_000_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.84));
    if (blob && blob.size < file.size) return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: blob.type });
  } catch {
    // The source file can still be uploaded if the browser cannot decode it.
  }
  return file;
}

export function ExpenseDialog({ categories, templates = [], expense, floating = false, shortcut }: {
  categories: Category[]; templates?: Template[]; expense?: Expense; floating?: boolean; shortcut?: Template;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const router = useRouter();
  const [draft, setDraft] = useState<Template | undefined>(shortcut);
  const [clock, setClock] = useState({ date: "", time: "" });
  const [requestId, setRequestId] = useState(expense?.request_id ?? "");
  const [version, setVersion] = useState(0);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [receiptExpense, setReceiptExpense] = useState("");
  const current = expense ?? draft;

  function open() {
    setDraft(shortcut);
    setClock(kolkataNow());
    setRequestId(expense?.request_id ?? crypto.randomUUID());
    setVersion(value => value + 1);
    setMessage("");
    setReceiptExpense("");
    dialog.current?.showModal();
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const data = new FormData(event.currentTarget);
    const file = data.get("attachment");
    data.delete("attachment");
    data.set("intent", "expense");
    data.set("id", expense?.id ?? "");
    data.set("request_id", requestId);
    setPending(true);
    busy.current = true;
    setMessage("");
    let savedId = receiptExpense;
    try {
      if (!savedId) {
        const result = await submitAction(data);
        if (!result.ok || !result.id) {
          setMessage(result.message ?? "Could not save expense.");
          return;
        }
        savedId = result.id;
      }
      if (file instanceof File && file.size > 0) {
        setReceiptExpense(savedId);
        const upload = new FormData();
        upload.set("intent", "receipt");
        upload.set("id", savedId);
        upload.set("file", await compress(file));
        const result = await submitAction(upload);
        if (!result.ok) {
          setMessage("Expense saved. " + (result.message ?? "The receipt could not be uploaded."));
          router.refresh();
          return;
        }
      }
      dialog.current?.close();
      window.dispatchEvent(new CustomEvent("dayledger-toast", { detail: "Expense saved." }));
      router.refresh();
    } catch {
      setMessage(savedId ? "Expense saved. Reconnect to retry the receipt." : "Connection lost. Reconnect and retry this expense.");
      if (savedId) router.refresh();
    } finally {
      setPending(false);
      busy.current = false;
    }
  }
  return <>
    <Button type="button" onClick={open} className={floating ? "mobile-fab" : ""} variant={expense || shortcut ? "outline" : "default"} aria-label={expense ? "Edit " + expense.name : shortcut ? "Use " + shortcut.name : "Add expense"}>
      {expense ? <><Pencil size={15} /> Edit</> : shortcut ? <><Zap size={15} />{shortcut.name}<span>{money(shortcut.amount_paise)}</span></> : <><Plus size={20} /><span>Add expense</span></>}
    </Button>
    <dialog className="sheet" ref={dialog} onCancel={event => { if (pending) event.preventDefault(); }} aria-label={expense ? "Edit expense" : "Add expense"}>
      <div className="sheet-inner">
        <div className="sheet-head"><h2>{expense ? "Edit expense" : "Add expense"}</h2><Button type="button" variant="ghost" disabled={pending} aria-label="Close" onClick={() => dialog.current?.close()}><X size={21} /></Button></div>
        {!expense && !receiptExpense && templates.length > 0 && <div className="quick-list">{templates.map(item => <button className="chip" type="button" key={item.id} onClick={() => { setDraft(item); setVersion(value => value + 1); }}>{item.name} · {money(item.amount_paise)}</button>)}</div>}
        <form key={version} onSubmit={save} className="action-form">
          <fieldset className="field-grid" disabled={pending || Boolean(receiptExpense)}>
            <label>Expense name<input name="name" required maxLength={100} defaultValue={current?.name} placeholder="e.g. Lunch" autoComplete="off" /></label>
            <label>Amount (₹)<input name="amount_paise" required inputMode="decimal" pattern="[0-9]+(\.[0-9]{1,2})?" placeholder="0.00" defaultValue={current ? current.amount_paise / 100 : ""} /></label>
            <label>Category<select name="category_id" required defaultValue={current?.category_id ?? categories.find(c => c.name === "Food")?.id}>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
            <label>Payment<select name="payment_method" defaultValue={current?.payment_method ?? "UPI"}>{payments.map(p => <option key={p}>{p}</option>)}</select></label>
            <label>Date<input name="spent_on" type="date" required defaultValue={expense?.spent_on ?? clock.date} /></label>
            <label>Time (IST)<input name="spent_at" type="time" required defaultValue={expense?.spent_at.slice(0, 5) ?? clock.time} /></label>
            <details className="full-field"><summary>Add notes</summary><label>Notes<textarea name="notes" maxLength={1000} defaultValue={expense?.notes} rows={2} /></label></details>
          </fieldset>
          <label className="attachment"><span><Paperclip size={16} /> {receiptExpense ? "Retry receipt" : "Receipt (optional)"}</span><input name="attachment" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={pending} /></label>
          <Button disabled={pending || categories.length === 0} type="submit">{pending ? "Saving…" : receiptExpense ? "Retry receipt" : "Save expense"}</Button>
          {message && <p role="alert" className="form-error">{message}</p>}
        </form>
      </div>
    </dialog>
  </>;
}
