"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/finance";

export type ChartDatum = { label: string; amount: number };
const palette = ["#0d9488", "#2563a0", "#d97706", "#4f7d70", "#db6c57", "#1e7493", "#69809f", "#a18452", "#166b5a", "#8b9a9c"];
const axisColor = "var(--muted)";
const tooltip = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" };
const formatValue = (value: number | string | readonly (string | number)[] | undefined) => [money(Number(value ?? 0)), "Spent"];
const compact = (value: number) => "₹" + new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value / 100);

export function SpendingChart({ data, mode = "line" }: { data: ChartDatum[]; mode?: "line" | "bar" }) {
  if (!data.some(row => row.amount > 0)) return <p className="chart-empty">No recorded spending in this period.</p>;
  const axes = <>
    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
    <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
    <YAxis tickFormatter={compact} width={61} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
    <Tooltip formatter={formatValue} contentStyle={tooltip} labelStyle={{ color: axisColor }} cursor={{ fill: "var(--soft)" }} />
  </>;
  return <div className="spending-chart" role="img" aria-label={mode === "line" ? "Spending trend" : "Spending comparison"}>
    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
      {mode === "line" ?
        <AreaChart data={data} margin={{ top: 12, right: 14, bottom: 4, left: -8 }}>
          {axes}<Area type="monotone" dataKey="amount" stroke="#0d9488" fill="var(--accent-soft)" strokeWidth={2.5} isAnimationActive={false} dot={data.length < 2} />
        </AreaChart> :
        <BarChart data={data} margin={{ top: 12, right: 14, bottom: 4, left: -8 }}>
          {axes}<Bar dataKey="amount" fill="#0d9488" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>}
    </ResponsiveContainer>
  </div>;
}
export function CategoryChart({ data, total }: { data: ChartDatum[]; total: number }) {
  return <div className="category-chart"><div className="donut" role="img" aria-label="Spending breakdown">
    {total > 0 ? <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}><PieChart>
      <Pie data={data} nameKey="label" dataKey="amount" innerRadius={52} outerRadius={73} paddingAngle={data.length > 1 ? 3 : 0} stroke="none" isAnimationActive={false}>{data.map((row, index) => <Cell key={row.label} fill={palette[index % palette.length]} />)}</Pie>
      <Tooltip formatter={formatValue} contentStyle={tooltip} />
    </PieChart></ResponsiveContainer> : <div className="empty-ring" />}
    <div className="donut-label"><small>Total spent</small><strong>{money(total)}</strong></div>
  </div>
  {data.length > 0 ? <ul className="category-legend">{data.map((row, index) => <li key={row.label}><span><i style={{ background: palette[index % palette.length] }} />{row.label}</span><strong>{money(row.amount)}</strong></li>)}</ul> : <p className="muted center">Category totals appear when you have expenses.</p>}</div>;
}
