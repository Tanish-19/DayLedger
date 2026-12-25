import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { dayLabel } from "./dates";
import { transactionHeaders, type makeReport } from "./report";

export async function pdfReport(report: ReturnType<typeof makeReport>) {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape", compress: true });
  const fontDirectory = path.join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans");
  for (const [file, weight] of [["Geist-Regular.ttf", "normal"], ["Geist-SemiBold.ttf", "bold"]]) {
    doc.addFileToVFS(file, (await readFile(path.join(fontDirectory, file))).toString("base64"));
    doc.addFont(file, "Geist", weight);
  }
  doc.setFont("Geist", "bold");
  doc.setFontSize(23);
  doc.setTextColor("#0F172A");
  doc.text("DayLedger · Financial report", 40, 52);
  doc.setFont("Geist", "normal");
  doc.setFontSize(11);
  doc.setTextColor("#64748B");
  doc.text(dayLabel(report.from) + " to " + dayLabel(report.to) + " · Asia/Kolkata", 40, 73);
  let y = 92;
  function table(head: string[], body: string[][]) {
    if (!body.length) return;
    if (y > 505) { doc.addPage(); y = 40; }
    autoTable(doc, {
      head: [head], body, startY: y, margin: { top: 40, left: 40, right: 40, bottom: 44 },
      styles: { font: "Geist", fontSize: 9, overflow: "linebreak", cellPadding: 6 },
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 248, 250] },
      rowPageBreak: "avoid",
      didDrawPage: data => { y = data.cursor?.y ?? y; },
    });
    y += 17;
  }
  table(["Summary", "Amount (₹)"], report.summary);
  table(["Budget month", "Budget (₹)", "Full month used"], report.budgets);
  table(["Category", "Spent (₹)"], report.categories);
  table(transactionHeaders, report.transactions);
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("Geist", "normal");
    doc.setFontSize(9);
    doc.setTextColor("#64748B");
    doc.text("DayLedger  /  Private financial report", 40, 570);
    doc.text(page + " / " + pages, 800, 570, { align: "right" });
  }
  return doc.output("arraybuffer");
}
