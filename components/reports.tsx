import { Download } from "lucide-react";
import { dayLabel } from "@/lib/dates";
import type { Ledger } from "@/lib/model";
import { selectedRange, type Query } from "@/lib/query";
import { makeReport, transactionHeaders } from "@/lib/report";
import { Empty, PageHeading, RangeFilters } from "./common";
import { PrintButton } from "./print-button";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

export function Reports({ ledger, viewer, path, month, today, query }: {
  ledger: Ledger; viewer: boolean; path: string; month: string; today: string; query: Query;
}) {
  const { from, to, invalid } = selectedRange(query, month);
  const report = invalid ? null : makeReport(ledger, from, to, today);
  const download = "/api/report?" + new URLSearchParams({ scope: viewer ? "viewer" : "admin", from, to }) + "&format=";
  return <>
    <div className="no-print"><PageHeading title="Reports" description="Download or print a financial summary." /><RangeFilters path={path} from={from} to={to} month={month} /></div>
    {!report ? <Card><p role="alert" className="form-error">Choose an end date on or after the start date.</p></Card> : <Card className="report-paper">
      <div className="card-title"><div><h2>Financial report</h2><p>{dayLabel(from)} to {dayLabel(to)}</p></div><div className="button-row no-print">
        <Button variant="outline" asChild><a href={download + "csv"} download><Download size={17} />CSV</a></Button><Button variant="outline" asChild><a href={download + "pdf"} download><Download size={17} />PDF</a></Button><PrintButton />
      </div></div>
      <dl className="forecast-list report-summary">{report.summary.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}</dl>
      <div className="settings-grid">
        <div><h3 className="subheading">Budget utilisation</h3>{report.budgets.length ? <dl className="forecast-list">{report.budgets.map(([month, amount, used]) => <div key={month}><dt>{month} · {amount}</dt><dd>{used} used</dd></div>)}</dl> : <p className="muted">No budget set in this period.</p>}</div>
        <div><h3 className="subheading">Category breakdown</h3>{report.categories.length ? <dl className="forecast-list">{report.categories.map(([name, amount]) => <div key={name}><dt>{name}</dt><dd>{amount}</dd></div>)}</dl> : <p className="muted">No expenses in this period.</p>}</div>
      </div>
      <h3 className="subheading">Detailed transactions</h3>
      {report.transactions.length ? <div className="table-wrap"><table><thead><tr>{transactionHeaders.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{report.transactions.map((row, index) => <tr key={index}>{row.map((value, column) => <td key={column}>{value || "—"}</td>)}</tr>)}</tbody></table></div> : <Empty title="No transactions in this period" />}
    </Card>}
  </>;
}
