import { expect, it } from "vitest";
import { readReceipt } from "@/lib/receipts";
import { pdfReport } from "@/lib/pdf-report";

it("rejects a disguised upload, validates magic bytes and limits file size", async () => {
  expect(await readReceipt(new File(["<script>invalid</script>"], "x.pdf", { type: "application/pdf" }))).toBeNull();
  expect(await readReceipt(new File(["%PDF-1.4\n"], "x.pdf", { type: "text/html" }))).toBeNull();
  expect(await readReceipt(new File([new Uint8Array(4_000_001)], "x.pdf", { type: "application/pdf" }))).toBeNull();
  expect((await readReceipt(new File(["%PDF-1.4\n"], "x.pdf", { type: "application/pdf" })))?.extension).toBe("pdf");
});

it("renders a downloadable PDF with an embedded font for rupee amounts", async () => {
  const pdf = Buffer.from(await pdfReport({
    from: "2027-01-01", to: "2027-01-31", summary: [["Total expenses", "₹1,250.25"]],
    budgets: [["2027-01", "₹10,000", "12.5%"]], categories: [["Food", "₹1,250.25"]],
    transactions: [["2027-01-01", "Expense", "Rent", "Food", "UPI", "₹1,250.25", ""]],
  }));
  expect(pdf.subarray(0, 8).toString()).toBe("%PDF-1.3");
  expect(pdf.includes("/ToUnicode")).toBe(true);
  expect(pdf.includes("/FontFile2")).toBe(true);
});
