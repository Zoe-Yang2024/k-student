"use client";

import { useEffect, useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/supabase/auth-context";
import { getDB } from "@/lib/db/dexie";
import type { Habit, HabitEntry } from "@/lib/db/schema";
import { nanoid } from "nanoid";

const ICONS = ["📋","📚","🏃","💪","🧘","🎯","✍️","🎵","🌱","💧","🍎","😴","📝","🧹"];

function getWeekDays() {
  const now = new Date();
  const day = now.getDay() || 7;
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - (day - 1) + i);
    days.push(d.toISOString().slice(0,10));
  }
  return days;
}

export default function CheckinPage() {
  const t = useTranslations("checkin");
  const { user } = useAuth();

  const [habits, setHabits] = useState<Habit[]>([]);
  const [entries, setEntries] = useState<HabitEntry[]>([]);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState("📋");
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [editHabit, setEditHabit] = useState<Habit | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("📋");

  useEffect(() => { if (!user) { setLoading(false); return; } loadData(); }, [user]);

  async function loadData() {
    const db = getDB(user!.id);
    const [allHabits, allEntries] = await Promise.all([db.habits.toArray(), db.habitEntries.orderBy("entry_date").reverse().toArray()]);
    setHabits(allHabits); setEntries(allEntries); setLoading(false);
  }

  async function handleAdd() {
    if (!newName.trim()) return;
    const db = getDB(user!.id);
    await db.habits.add({ id: nanoid(), user_id: user!.id, name: newName.trim(), icon: newIcon, frequency: "daily", status: "active", created_at: new Date().toISOString() });
    setNewName(""); await loadData();
  }

  async function toggleHabit(habit: Habit) {
    const db = getDB(user!.id);
    const today = new Date().toISOString().slice(0,10);
    const existing = await db.habitEntries.where({ habit_id: habit.id }).and((e: HabitEntry) => e.entry_date === today).first();
    const now = new Date().toISOString();
    if (existing) {
      await db.habitEntries.update(existing.id, { completed:!existing.completed, completed_at: existing.completed?null:now });
    } else {
      await db.habitEntries.add({ id:nanoid(), habit_id:habit.id, user_id:user!.id, entry_date:today, completed:true, completed_at:now, created_at:now });
    }
    await loadData();
  }

  async function deleteHabit(id: string) {
    const db = getDB(user!.id);
    await db.habits.delete(id);
    await db.habitEntries.where({ habit_id: id }).delete();
    await loadData();
  }

  async function saveEditHabit() {
    if (!editHabit || !editName.trim()) return;
    const db = getDB(user!.id);
    await db.habits.update(editHabit.id, { name: editName.trim(), icon: editIcon });
    setEditHabit(null);
    await loadData();
  }

  function startEdit(h: Habit) { setEditHabit(h); setEditName(h.name); setEditIcon(h.icon); }

  const todayStr = new Date().toISOString().slice(0,10);
  const weekDays = getWeekDays();

  function getStreak(habitId: string): number {
    let streak = 0;
    const he = entries.filter(e => e.habit_id===habitId && e.completed).sort((a,b) => b.entry_date.localeCompare(a.entry_date));
    if (!he.length) return 0;
    const today = new Date();
    for (let i=0; ; i++) {
      const d = new Date(today); d.setDate(d.getDate()-i);
      const ds = d.toISOString().slice(0,10);
      if (he.some(e => e.entry_date===ds)) streak++;
      else if (i>0) break; else break;
    }
    return streak;
  }

  function getCompletionRate(habitId: string): number {
    const he = entries.filter(e => e.habit_id===habitId && e.completed);
    if (!he.length) return 0;
    const dates = [...new Set(he.map(e => e.entry_date))];
    const first = dates.sort()[0];
    const days = Math.max(1, Math.ceil((Date.now() - new Date(first).getTime()) / 86400000));
    return Math.round(dates.length / Math.max(1, days) * 100);
  }

  if (!user) return <div className="text-center py-20 text-muted-foreground">{t("loginRequired")}</div>;
  if (loading) return <div className="space-y-4 animate-pulse"><div className="h-8 w-32 rounded bg-muted"/><div className="h-64 rounded-lg bg-muted"/></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {/* Add habit form */}
      <div className="rounded-lg border p-4 space-y-3">
        <p className="text-sm font-medium">{t("addHabit")}</p>
        <div className="flex gap-1 flex-wrap">
          {ICONS.map(icon => (
            <button key={icon} onClick={() => setNewIcon(icon)} className={`text-lg p-1.5 rounded transition-colors ${newIcon===icon?"bg-primary/20 ring-1 ring-primary":"hover:bg-muted"}`}>{icon}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <input type="text" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key==="Enter" && handleAdd()}
            placeholder={t("namePlaceholder")} className="flex-1 rounded-md border px-3 py-1.5 text-sm bg-background" />
          <button onClick={handleAdd} className="rounded-md bg-primary px-4 py-1.5 text-sm text-primary-foreground hover:bg-primary/90">{t("add")}</button>
        </div>
      </div>

      {/* Edit modal */}
      {editHabit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={() => setEditHabit(null)}>
          <div className="rounded-lg border bg-background p-6 shadow-lg w-80 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="font-semibold text-sm">{t("editHabitTitle")}</h3>
            <div className="flex gap-1 flex-wrap">
              {ICONS.map(icon => (
                <button key={icon} onClick={() => setEditIcon(icon)} className={`text-lg p-1 rounded ${editIcon===icon?"bg-primary/20 ring-1 ring-primary":"hover:bg-muted"}`}>{icon}</button>
              ))}
            </div>
            <input type="text" value={editName} onChange={e => setEditName(e.target.value)}
              onKeyDown={e => e.key==="Enter" && saveEditHabit()}
              placeholder={t("namePlaceholder")} className="w-full rounded-md border px-3 py-1.5 text-sm bg-background" autoFocus />
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditHabit(null)} className="rounded-md border px-3 py-1.5 text-xs">{t("cancelEdit")}</button>
              <button onClick={saveEditHabit} className="rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground">{t("saveHabit")}</button>
            </div>
          </div>
        </div>
      )}

      {/* Week heatmap header */}
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">{t("weekView")}</h2>
        <div className="flex gap-2 text-xs text-muted-foreground mb-1">
          {["sun","mon","tue","wed","thu","fri","sat"].map((d,i) => (
            <div key={i} className="w-8 text-center">{t(d)}</div>
          ))}
        </div>
      </div>

      {/* Habits with week view */}
      {habits.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">{t("empty")}</p>
      ) : (
        <div className="space-y-3">
          {habits.map(habit => {
            const todayEntry = entries.find(e => e.habit_id===habit.id && e.entry_date===todayStr);
            const done = todayEntry?.completed || false;
            const streak = getStreak(habit.id);
            const rate = getCompletionRate(habit.id);
            const totalDays = new Set(entries.filter(e => e.habit_id===habit.id && e.completed).map(e => e.entry_date)).size;

            return (
              <div key={habit.id} className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center gap-3">
                  <span className="text-xl">{habit.icon}</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{habit.name}</p>
                    <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                      <span>{t("streak")}: {streak}{t("days")}</span>
                      <span>{t("completion")}: {rate}%</span>
                      <span>{t("totalDays")}: {totalDays}{t("days")}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => startEdit(habit)} className="rounded p-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">{t("editHabit")}</button>
                    <button onClick={() => deleteHabit(habit.id)} className="rounded p-1 text-xs text-muted-foreground hover:text-red-500 transition-colors">{t("delete")}</button>
                  </div>
                </div>

                {/* Week heatmap dots */}
                <div className="flex gap-2">
                  {weekDays.map(day => {
                    const dayEntry = entries.find(e => e.habit_id===habit.id && e.entry_date===day);
                    const checked = dayEntry?.completed || false;
                    const isToday = day === todayStr;
                    return (
                      <button key={day} onClick={() => {
                        if (day === todayStr) toggleHabit(habit);
                      }} className={`w-8 h-8 rounded-full flex items-center justify-center text-xs transition-colors
                        ${checked ? "bg-green-500 text-white" : isToday ? "border-2 border-primary bg-primary/10" : "bg-muted text-muted-foreground"}
                        ${day === todayStr ? "cursor-pointer hover:bg-primary/20" : "cursor-default"}
                      `}>
                        {checked ? "✓" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
