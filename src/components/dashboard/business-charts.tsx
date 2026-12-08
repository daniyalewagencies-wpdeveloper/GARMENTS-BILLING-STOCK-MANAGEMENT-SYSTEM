"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type ChartPoint = {
  month: string;
  billed: number;
  payments: number;
  expenses: number;
};

export function BusinessCharts({ data }: { data: ChartPoint[] }) {
  return (
    <section className="border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="font-semibold text-slate-950">Last 6 months - actual records</h2>
      <p className="mt-1 text-xs text-slate-500">
        Net recorded cash flow is payments minus active expenses. It is not accounting profit.
      </p>
      <div className="mt-5 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="billed" name="Billed" fill="#1d4ed8" />
            <Bar dataKey="payments" name="Payments" fill="#059669" />
            <Bar dataKey="expenses" name="Expenses" fill="#dc2626" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
