import { BookOpen, Bus, CircleHelp, Clapperboard, Coffee, Heart, House, BriefcaseBusiness, Plus, ReceiptText, ShoppingBag, ShoppingBasket, Smartphone, Utensils, Zap } from "lucide-react";
import type { Category, Expense, Ledger } from "@/lib/model";
import { money } from "@/lib/finance";
import { ActionForm } from "./action-form";
import { ExpenseDialog } from "./expense-form";

const categoryGlyphs = { food: Utensils, transport: Bus, home: House, groceries: ShoppingBasket, shopping: ShoppingBag, medical: Plus, entertainment: Clapperboard, phone: Smartphone, utilities: Zap, other: CircleHelp, coffee: Coffee, book: BookOpen, work: BriefcaseBusiness, heart: Heart };
export function Transaction({ expense, ledger, viewer, detailed = false }: {
  expense: Expense; ledger: Pick<Ledger, "categories" | "receipts">; viewer: boolean; detailed?: boolean;
}) {
  const category: Category | undefined = ledger.categories.find(row => row.id === expense.category_id);
  const Icon = category ? categoryGlyphs[category.icon] : CircleHelp;
  const receipt = ledger.receipts.find(row => row.expense_id === expense.id);
  const url = "/api/receipt?id=" + expense.id + "&scope=" + (viewer ? "viewer" : "admin");
  return <div className="transaction">
    <span className="transaction-icon"><Icon size={18} /></span>
    <div className="transaction-data"><strong>{expense.name}</strong><small>{category?.name ?? "Uncategorized"} · {expense.payment_method}{detailed && " · " + expense.spent_at.slice(0, 5)}{(expense.generated || expense.recurring_id) && " · Recurring"}</small>
      {detailed && expense.notes && <p>{expense.notes}</p>}
      {detailed && receipt && <a className="receipt-link" href={url} target="_blank" rel="noreferrer"><ReceiptText size={16} /> View receipt</a>}
      {detailed && !viewer && <div className="row-actions">
        <ExpenseDialog categories={ledger.categories} expense={expense} />
        {receipt && <ActionForm intent="receipt-delete" fields={{ id: expense.id }} label="Remove receipt" confirm="Remove this receipt?" danger />}
        <ActionForm intent="expense-delete" fields={{ id: expense.id }} label="Delete" confirm={"Delete " + expense.name + "?"} danger />
      </div>}
    </div>
    <strong className="transaction-amount">{money(expense.amount_paise)}</strong>
  </div>;
}
