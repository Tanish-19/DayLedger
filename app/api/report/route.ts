import { adminAccess, viewerAccess } from "@/lib/access";
import { kolkataNow, validDay } from "@/lib/dates";
import { loadLedger } from "@/lib/ledger";
import { pdfReport } from "@/lib/pdf-report";
import { csvReport, makeReport } from "@/lib/report";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const viewer = query.get("scope") === "viewer";
  const access = viewer ? await viewerAccess() : await adminAccess();
  if (!access) return new Response("Report unavailable.", { status: 401 });
  const from = query.get("from") ?? "";
  const to = query.get("to") ?? "";
  const format = query.get("format");
  if (!validDay(from) || !validDay(to) || from > to || (format !== "csv" && format !== "pdf")) {
    return new Response("Choose a valid report format and date range.", { status: 400 });
  }
  try {
    const ledger = await loadLedger(access.db, access.owner, { parts: ["expenses", "income", "categories", "budgets"] });
    const report = makeReport(ledger, from, to, kolkataNow().date);
    const body = format === "csv" ? csvReport(report) : await pdfReport(report);
    return new Response(body, { headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/pdf",
      "Content-Disposition": 'attachment; filename="DayLedger-' + from + "-to-" + to + "." + format + '"',
    } });
  } catch {
    return new Response("Report generation failed. Try again.", { status: 502 });
  }
}
