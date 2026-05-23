"use client";

import { useEffect, useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/supabase/auth-context";
import { getDB } from "@/lib/db/dexie";
import type { TimeEntry } from "@/lib/db/schema";
import { nanoid } from "nanoid";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const CATEGORIES = ["study", "work", "exercise", "leisure", "other"] as const;
const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

type Tab = "today" | "week" | "month" | "history";

function getWeekRange() {
  const now = new Date();
  const day = now.getDay() || 7;
  const monday = new Date(now); monday.setDate(now.getDate() - day + 1); monday.setHours(0,0,0,0);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6); sunday.setHours(23,59,59,999);
  return { start: monday.toISOString().slice(0,10), end: sunday.toISOString().slice(0,10) };
}

export default function TimePage() {
  const t = useTranslations("time");
  const { user } = useAuth();

  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [activeEntry, setActiveEntry] = useState<TimeEntry | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [category, setCategory] = useState("study");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("today");

  useEffect(() => { if (!user) { setLoading(false); return; } loadEntries(); }, [user]);

  useEffect(() => {
    if (!activeEntry) return;
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - new Date(activeEntry.start_time).getTime()) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeEntry]);

  async function loadEntries() {
    const db = getDB(user!.id);
    const all = await db.timeEntries.orderBy("start_time").reverse().toArray();
    setEntries(all);
    const active = all.find((e: TimeEntry) => !e.end_time);
    if (active) { setActiveEntry(active); setElapsed(Math.floor((Date.now() - new Date(active.start_time).getTime()) / 1000)); }
    setLoading(false);
  }

  async function startTracking() {
    const db = getDB(user!.id);
    const now = new Date().toISOString();
    const entry: TimeEntry = { id: nanoid(), user_id: user!.id, category, description: description.trim() || "", start_time: now, end_time: null, duration_minutes: 0, created_at: now };
    await db.timeEntries.add(entry);
    setActiveEntry(entry); setElapsed(0); setDescription("");
    await loadEntries();
  }

  async function stopTracking() {
    if (!activeEntry) return;
    const db = getDB(user!.id);
    const endTime = new Date().toISOString();
    const durationMin = Math.round((Date.now() - new Date(activeEntry.start_time).getTime()) / 60000);
    await db.timeEntries.update(activeEntry.id, { end_time: endTime, duration_minutes: durationMin });
    setActiveEntry(null); setElapsed(0);
    await loadEntries();
  }

  async function deleteEntry(id: string) {
    const db = getDB(user!.id);
    await db.timeEntries.delete(id);
    await loadEntries();
  }

  function formatTime(seconds: number) {
    const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
    return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayEntries = entries.filter(e => e.start_time.startsWith(todayStr));
  const todayTotal = todayEntries.reduce((s, e) => s + (e.duration_minutes || 0), 0);

  // Week calculations
  const weekRange = getWeekRange();
  const weekEntries = entries.filter(e => e.start_time.slice(0,10) >= weekRange.start && e.start_time.slice(0,10) <= weekRange.end);

  const weekChartData = useMemo(() => {
    const days: Record<string, number> = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekRange.start); d.setDate(d.getDate() + i);
      days[d.toISOString().slice(0,10)] = 0;
    }
    weekEntries.forEach(e => {
      const day = e.start_time.slice(0,10);
      if (days[day] !== undefined) days[day] += (e.duration_minutes || 0);
    });
    return Object.entries(days).map(([date, mins]) => ({ date: date.slice(5), minutes: mins }));
  }, [weekEntries, weekRange]);

  // Month calculations
  const monthStr = todayStr.slice(0, 7);
  const monthEntries = entries.filter(e => e.start_time.startsWith(monthStr));

  // Category breakdown pie
  const categoryData = useMemo(() => {
    const cats: Record<string, number> = {};
    CATEGORIES.forEach(c => { cats[c] = 0; });
    monthEntries.forEach(e => { cats[e.category] = (cats[e.category] || 0) + (e.duration_minutes || 0); });
    return Object.entries(cats).filter(([,v]) => v > 0).map(([k, v]) => ({ name: t(`category.${k}`), value: v }));
  }, [monthEntries, t]);

  const weekTotal = weekEntries.reduce((s, e) => s + (e.duration_minutes || 0), 0);
  const monthTotal = monthEntries.reduce((s, e) => s + (e.duration_minutes || 0), 0);

  const filtered = tab === "today" ? todayEntries : tab === "week" ? weekEntries : tab === "month" ? monthEntries : entries;

  if (!user) return <div className="text-center py-20 text-muted-foreground">{t("loginRequired")}</div>;
  if (loading) return <div className="space-y-4 animate-pulse"><div className="h-8 w-32 rounded bg-muted"/><div className="h-64 rounded-lg bg-muted"/></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {/* Timer */}
      {activeEntry ? (
        <div className="rounded-lg border border-primary/50 p-6 text-center space-y-4 bg-primary/5">
          <p className="text-sm text-muted-foreground">{t(`category.${activeEntry.category}`)}{activeEntry.description && ` - ${activeEntry.description}`}</p>
          <p className="text-5xl font-mono font-bold tabular-nums tracking-wider">{formatTime(elapsed)}</p>
          <button onClick={stopTracking} className="rounded-md bg-red-500 px-6 py-2 text-sm text-white hover:bg-red-600">{t("stop")}</button>
        </div>
      ) : (
        <div className="rounded-lg border p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <select value={category} onChange={e => setCategory(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background">
              {CATEGORIES.map(c => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
            </select>
            <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder={t("description")} className="flex-1 rounded-md border px-3 py-1.5 text-sm bg-background" />
          </div>
          <button onClick={startTracking} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90">{t("start")}</button>
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border p-3 text-center"><p className="text-xl font-bold">{todayTotal}</p><p className="text-xs text-muted-foreground">{t("today")} (min)</p></div>
        <div className="rounded-lg border p-3 text-center"><p className="text-xl font-bold">{weekTotal}</p><p className="text-xs text-muted-foreground">{t("weeklyTotal")} (min)</p></div>
        <div className="rounded-lg border p-3 text-center"><p className="text-xl font-bold">{monthTotal}</p><p className="text-xs text-muted-foreground">{t("month")} (min)</p></div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border p-4">
          <h3 className="font-semibold mb-3 text-sm">{t("week")}</h3>
          {weekChartData.every(d => d.minutes === 0) ? (
            <p className="text-xs text-muted-foreground py-4 text-center">{t("empty")}</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={weekChartData}><CartesianGrid strokeDasharray="3 3" opacity={0.3}/><XAxis dataKey="date" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip formatter={(v) => `${v} min`}/><Bar dataKey="minutes" fill="#6366f1" radius={[4,4,0,0]}/></BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="rounded-lg border p-4">
          <h3 className="font-semibold mb-3 text-sm">{t("categoryBreakdown")}</h3>
          {categoryData.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">{t("empty")}</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart><Pie data={categoryData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3} dataKey="value">{categoryData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]}/>)}</Pie><Tooltip formatter={(v) => `${v} min`}/><Legend formatter={(v) => <span className="text-xs">{v}</span>}/></PieChart>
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
        {(["today","week","month","history"] as Tab[]).map(tabKey => (
          <button key={tabKey} onClick={() => setTab(tabKey)} className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${tab === tabKey ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {t(tabKey)}
          </button>
        ))}
      </div>

      {/* Entries list */}
      <div className="space-y-1">
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{t("empty")}</p>
        ) : (
          filtered.slice(0, 50).map(entry => (
            <div key={entry.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="flex-1">
                <p className="text-sm">{t(`category.${entry.category}`)}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(entry.start_time).toLocaleString("zh-CN", { month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit" })}
                  {entry.end_time && ` → ${new Date(entry.end_time).toLocaleString("zh-CN", { hour:"2-digit", minute:"2-digit" })}`}
                  {entry.description && ` · ${entry.description}`}
                </p>
              </div>
              <p className="text-sm font-mono">{entry.duration_minutes || 0}min</p>
              <button onClick={() => deleteEntry(entry.id)} className="text-xs text-muted-foreground hover:text-red-500">{t("delete")}</button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
