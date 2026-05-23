"use client";

import { useEffect, useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/supabase/auth-context";
import { getDB } from "@/lib/db/dexie";
import type { Transaction } from "@/lib/db/schema";
import { nanoid } from "nanoid";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const EXPENSE_CATS = ["food","transport","shopping","entertainment","housing","education","other"] as const;
const INCOME_CATS = ["salary","allowance","parttime","refund","other"] as const;
const COLORS = ["#ef4444","#f59e0b","#6366f1","#10b981","#8b5cf6","#ec4899","#14b8a6"];

type Tab = "month" | "history";

export default function AccountingPage() {
  const t = useTranslations("accounting");
  const { user } = useAuth();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense"|"income">("expense");
  const [category, setCategory] = useState("food");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("month");
  const [budget, setBudget] = useState(500000);
  const [budgetInput, setBudgetInput] = useState("");
  const [showBudget, setShowBudget] = useState(false);

  useEffect(() => { if (!user) { setLoading(false); return; } loadTransactions(); }, [user]);

  async function loadTransactions() {
    const db = getDB(user!.id);
    const all = await db.transactions.orderBy("date").reverse().toArray();
    setTransactions(all);
    setLoading(false);
  }

  async function handleAdd() {
    const num = parseInt(amount);
    if (!num || num <= 0) return;
    const db = getDB(user!.id);
    const now = new Date().toISOString();
    await db.transactions.add({ id: nanoid(), user_id: user!.id, amount: num, type, category, description: description.trim()||"", date: now.slice(0,10), created_at: now });
    setAmount(""); setDescription("");
    await loadTransactions();
  }

  async function deleteTransaction(id: string) {
    const db = getDB(user!.id);
    await db.transactions.delete(id);
    await loadTransactions();
  }

  const monthStr = new Date().toISOString().slice(0,7);
  const monthTxs = transactions.filter(t => t.date.startsWith(monthStr));
  const monthIncome = monthTxs.filter(t => t.type==="income").reduce((s,t) => s+t.amount, 0);
  const monthExpense = monthTxs.filter(t => t.type==="expense").reduce((s,t) => s+t.amount, 0);
  const monthBalance = monthIncome - monthExpense;

  const allIncome = transactions.filter(t => t.type==="income").reduce((s,t) => s+t.amount, 0);
  const allExpense = transactions.filter(t => t.type==="expense").reduce((s,t) => s+t.amount, 0);
  const allBalance = allIncome - allExpense;

  // Monthly bar chart
  const monthlyChartData = useMemo(() => {
    const months: Record<string, { income: number; expense: number }> = {};
    transactions.forEach(t => {
      const m = t.date.slice(0,7);
      if (!months[m]) months[m] = { income:0, expense:0 };
      if (t.type==="income") months[m].income += t.amount;
      else months[m].expense += t.amount;
    });
    return Object.entries(months).sort().slice(-6).map(([m, v]) => ({
      month: m.slice(2),
      income: Math.round(v.income/10000),
      expense: Math.round(v.expense/10000),
    }));
  }, [transactions]);

  // Category pie chart (expense only)
  const categoryData = useMemo(() => {
    const cats: Record<string, number> = {};
    EXPENSE_CATS.forEach(c => { cats[c]=0; });
    monthTxs.filter(t => t.type==="expense").forEach(t => { cats[t.category] += t.amount; });
    return Object.entries(cats).filter(([,v])=>v>0).map(([k,v]) => ({ name: t(`category.${k}`), value: Math.round(v/10000) }));
  }, [monthTxs, t]);

  const cats = type==="expense" ? EXPENSE_CATS : INCOME_CATS;
  const displayTxs = tab==="month" ? monthTxs : transactions;

  if (!user) return <div className="text-center py-20 text-muted-foreground">{t("loginRequired")}</div>;
  if (loading) return <div className="space-y-4 animate-pulse"><div className="h-8 w-32 rounded bg-muted"/><div className="h-64 rounded-lg bg-muted"/></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {/* Add form */}
      <div className="rounded-lg border p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} onKeyDown={e => e.key==="Enter" && handleAdd()} placeholder={t("amount")} className="w-28 rounded-md border px-3 py-1.5 text-sm bg-background" />
          <select value={type} onChange={e => { const v = e.target.value as "expense"|"income"; setType(v); setCategory(v==="expense"?"food":"salary"); }} className="rounded-md border px-2 py-1.5 text-sm bg-background">
            <option value="expense">{t("expense")}</option><option value="income">{t("income")}</option>
          </select>
          <select value={category} onChange={e => setCategory(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background">
            {cats.map(c => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
          </select>
          <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder={t("description")} className="flex-1 rounded-md border px-3 py-1.5 text-sm bg-background" />
          <button onClick={handleAdd} className="rounded-md bg-primary px-4 py-1.5 text-sm text-primary-foreground hover:bg-primary/90">{t("add")}</button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        <div className="rounded-lg border p-3 text-center">
          <p className="text-lg font-bold text-green-600">{(monthIncome/10000).toFixed(1)}만</p>
          <p className="text-xs text-muted-foreground">{t("income")}</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          <p className="text-lg font-bold text-red-500">{(monthExpense/10000).toFixed(1)}만</p>
          <p className="text-xs text-muted-foreground">{t("expense")}</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          <p className={`text-lg font-bold ${monthBalance>=0?"text-green-600":"text-red-500"}`}>{(monthBalance/10000).toFixed(1)}만</p>
          <p className="text-xs text-muted-foreground">{t("balance")}</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          {showBudget ? (
            <div className="flex items-center gap-1">
              <input type="number" value={budgetInput} onChange={e => setBudgetInput(e.target.value)} onKeyDown={e => { if(e.key==="Enter"){ setBudget(parseInt(budgetInput)||500000); setShowBudget(false); } }} placeholder="만원" className="w-16 rounded border px-1 py-0.5 text-xs text-center" autoFocus />
              <button onClick={() => { setBudget(parseInt(budgetInput)||500000); setShowBudget(false); }} className="text-xs text-primary">{t("budgetSet")}</button>
            </div>
          ) : (
            <>
              <p className="text-lg font-bold">{(budget/10000).toFixed(0)}만</p>
              <button onClick={() => { setBudgetInput(String(budget/10000)); setShowBudget(true); }} className="text-xs text-muted-foreground hover:text-primary">{t("budget")}</button>
            </>
          )}
        </div>
      </div>

      {/* Budget progress */}
      <div className="rounded-lg border p-3 space-y-1">
        <div className="flex justify-between text-xs"><span>{t("expense")} / {t("budget")}</span><span>{Math.round(monthExpense/budget*100)}%</span></div>
        <div className="h-2 rounded-full bg-muted overflow-hidden"><div className={`h-full rounded-full transition-all ${monthExpense>budget?"bg-red-500":"bg-primary"}`} style={{width: Math.min(monthExpense/budget*100,100)+"%"}}/></div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border p-4">
          <h3 className="font-semibold mb-3 text-sm">{t("monthlyTotal")} (만원)</h3>
          {monthlyChartData.length===0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">{t("empty")}</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={monthlyChartData}><CartesianGrid strokeDasharray="3 3" opacity={0.3}/><XAxis dataKey="month" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip/><Bar dataKey="income" fill="#10b981" name={t("income")} radius={[4,4,0,0]}/><Bar dataKey="expense" fill="#ef4444" name={t("expense")} radius={[4,4,0,0]}/></BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="rounded-lg border p-4">
          <h3 className="font-semibold mb-3 text-sm">{t("categoryBreakdown")} (만원)</h3>
          {categoryData.length===0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">{t("empty")}</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart><Pie data={categoryData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3} dataKey="value">{categoryData.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip/><Legend formatter={v => <span className="text-xs">{v}</span>}/></PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* AI Insight */}
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
        <p className="text-xs font-medium text-primary mb-1">{t("aiInsight")}</p>
        {aiLoading ? (
          <p className="text-sm text-muted-foreground animate-pulse">{t("aiLoading")}</p>
        ) : (
          <p className="text-sm">{aiInsight || t("aiDefault")}</p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border p-1 bg-muted/50">
        {(["month","history"] as Tab[]).map(tabKey => (
          <button key={tabKey} onClick={() => setTab(tabKey)} className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${tab===tabKey?"bg-background shadow-sm":"text-muted-foreground hover:text-foreground"}`}>
            {t(tabKey)}
          </button>
        ))}
      </div>

      {/* Transaction list */}
      <div className="space-y-1">
        {displayTxs.length===0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{t("empty")}</p>
        ) : (
          displayTxs.slice(0,50).map(tx => (
            <div key={tx.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="flex-1"><p className="text-sm">{t(`category.${tx.category}`)}{tx.description&&` · ${tx.description}`}</p><p className="text-xs text-muted-foreground">{tx.date}</p></div>
              <p className={`text-sm font-semibold ${tx.type==="income"?"text-green-600":"text-red-500"}`}>{tx.type==="income"?"+":"-"}{(tx.amount/10000).toFixed(1)}만</p>
              <button onClick={() => deleteTransaction(tx.id)} className="text-xs text-muted-foreground hover:text-red-500">{t("delete")}</button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
