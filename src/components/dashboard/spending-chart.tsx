"use client";

import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";

import { formatMoney } from "@/lib/utils";

type SpendingChartProps = {
  data: { label: string; amountMinor: number }[];
};

export function SpendingChart({ data }: SpendingChartProps) {
  return (
    <ResponsiveContainer width="100%" height={164}>
      <AreaChart data={data} margin={{ top: 12, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="spending" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#176b50" stopOpacity={0.22} />
            <stop offset="100%" stopColor="#176b50" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#7b8a84", fontSize: 11 }} />
        <Tooltip
          cursor={{ stroke: "#b7c8c0", strokeDasharray: "4 4" }}
          formatter={(value) => formatMoney(Number(value))}
          contentStyle={{ borderRadius: 14, borderColor: "#dde5de", boxShadow: "0 8px 20px rgba(31,54,45,.08)" }}
        />
        <Area type="monotone" dataKey="amountMinor" stroke="#176b50" strokeWidth={2.5} fill="url(#spending)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
