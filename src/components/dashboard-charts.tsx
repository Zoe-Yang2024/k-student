"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";

const COLORS = [
  "#3b82f6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
];

interface TimeData {
  name: string;
  minutes: number;
}

interface ExpenseData {
  name: string;
  amount: number;
}

function formatTime(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatKRW(amount: number) {
  if (amount >= 10000) return `${(amount / 10000).toFixed(1)}만원`;
  return `${amount.toLocaleString()}원`;
}

export function TimePieChart({ data }: { data: TimeData[] }) {
  if (!data || data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No time data yet
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={50}
          outerRadius={80}
          paddingAngle={3}
          dataKey="minutes"
          nameKey="name"
        >
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(value: unknown) => [formatTime(value as number), "Time"]} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TimeLegend({
  data,
}: {
  data: TimeData[];
}) {
  if (!data || data.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-3 justify-center mt-2">
      {data.map((item, index) => (
        <div key={item.name} className="flex items-center gap-1.5 text-xs">
          <span
            className="h-2.5 w-2.5 rounded-full inline-block"
            style={{ backgroundColor: COLORS[index % COLORS.length] }}
          />
          <span className="text-muted-foreground">{item.name}</span>
          <span className="font-medium">{formatTime(item.minutes)}</span>
        </div>
      ))}
    </div>
  );
}

export function ExpenseBarChart({ data }: { data: ExpenseData[] }) {
  if (!data || data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No expense data yet
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatKRW(v)} />
        <Tooltip formatter={(value: unknown) => [formatKRW(value as number), "Amount"]} />
        <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={40}>
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WeeklyTrendChart({
  data,
}: {
  data: { day: string; study: number; work: number }[];
}) {
  if (!data || data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No weekly data yet
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}m`} />
        <Tooltip />
        <Legend />
        <Bar
          dataKey="study"
          name="Study"
          stackId="a"
          fill={COLORS[0]}
          radius={[0, 0, 0, 0]}
        />
        <Bar
          dataKey="work"
          name="Work"
          stackId="a"
          fill={COLORS[1]}
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}