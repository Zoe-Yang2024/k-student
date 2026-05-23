"use client";

import { useEffect, useState, useMemo } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useAuth } from "@/lib/supabase/auth-context";
import { Link } from "@/i18n/navigation";
import { getDB } from "@/lib/db/dexie";
import type { Task, TimeEntry, Transaction, Habit, HabitEntry } from "@/lib/db/schema";
import {
  TimePieChart,
  TimeLegend,
  ExpenseBarChart,
} from "@/components/dashboard-charts";

function getGreeting(hour: number) {
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const { user } = useAuth();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [todayHabitEntries, setTodayHabitEntries] = useState<HabitEntry[]>([]);
  const [coachMessage, setCoachMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    (async () => {
      const db = getDB(user.id);
      const [
        allTasks,
        allTimeEntries,
        allTransactions,
        allHabits,
        allHabitEntries,
      ] = await Promise.all([
        db.tasks.toArray(),
        db.timeEntries.toArray(),
        db.transactions.toArray(),
        db.habits.toArray(),
        db.habitEntries.toArray(),
      ]);

      setTasks(allTasks.filter((task) => task.status !== "completed"));
      setTimeEntries(allTimeEntries);
      setTransactions(allTransactions);
      setHabits(allHabits);

      const today = new Date().toISOString().slice(0, 10);
      setTodayHabitEntries(allHabitEntries.filter((entry) => entry.entry_date === today));
      setLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    if (!user || loading) return;
    const pendingTasks = tasks;
    const habitNames = habits.map((h) => h.name).join(", ");

    const ctx = [
      `User has ${pendingTasks.length} pending tasks: ${pendingTasks.slice(0, 5).map((x) => x.title).join("; ")}`,
      `Habits: ${habitNames || "none"}`,
      `Habits completed today: ${todayHabitEntries.filter((e) => e.completed).length}/${habits.length}`,
      `Reply in ${locale === "ko-KR" ? "Korean" : locale === "zh-CN" ? "Chinese" : "English"}. Be brief and encouraging.`,
    ].join(". ");

    fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ context: ctx }),
    })
      .then((res) => res.json())
      .then((data) => setCoachMessage(data.message))
      .catch(() => setCoachMessage(t("aiDefault")));
  }, [user, loading, tasks.length]);

  const timeDistribution = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const todayEntries = timeEntries.filter((e) => e.start_time.startsWith(today));
    const map: Record<string, number> = {};
    todayEntries.forEach((e) => {
      const cat = e.category || "other";
      map[cat] = (map[cat] || 0) + (e.duration_minutes || 0);
    });
    const labels: Record<string, string> = { study: "Study", work: "Work", exercise: "Exercise", leisure: "Leisure" };
    return Object.entries(map).map(([key, minutes]) => ({ name: labels[key] || key, minutes }));
  }, [timeEntries]);

  const expenseDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.filter((tx) => tx.type === "expense").forEach((tx) => {
      const cat = tx.category || "other";
      map[cat] = (map[cat] || 0) + tx.amount;
    });
    return Object.entries(map).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const greeting = t(getGreeting(new Date().getHours()));
  const userName = user?.user_metadata?.name || user?.email?.split("@")[0] || t("guest");
  const todayTotalMinutes = timeEntries
    .filter((entry) => entry.start_time.startsWith(new Date().toISOString().slice(0, 10)))
    .reduce((sum, entry) => sum + (entry.duration_minutes || 0), 0);
  const weeklyIncome = transactions.filter((tx) => tx.type === "income").reduce((sum, tx) => sum + tx.amount, 0);
  const weeklyExpense = transactions.filter((tx) => tx.type === "expense").reduce((sum, tx) => sum + tx.amount, 0);

  const stats = [
    { label: t("tasks"), value: tasks.length.toString(), href: "/tasks" },
    { label: t("timeTotal"), value: `${todayTotalMinutes}m`, href: "/time" },
    { label: t("balance"), value: `${((weeklyIncome - weeklyExpense) / 10000).toFixed(1)}만원`, href: "/accounting" },
    { label: t("habitsDone"), value: `${todayHabitEntries.filter((e) => e.completed).length}/${habits.length || 0}`, href: "/checkin" },
  ];

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 rounded bg-muted" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1,2,3,4].map((i) => <div key={i} className="h-24 rounded-lg bg-muted" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{greeting}, {userName}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t("subtitle")}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-lg border p-4 hover:border-primary/50 transition-colors">
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold mb-2">{t("timeDistribution")}</h2>
          <TimePieChart data={timeDistribution} />
          <TimeLegend data={timeDistribution} />
        </div>
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold mb-2">{t("expenseBreakdown")}</h2>
          <ExpenseBarChart data={expenseDistribution} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">{t("todayTasks")}</h2>
            <Link href="/tasks" className="text-xs text-primary">{t("viewAll")}</Link>
          </div>
          {tasks.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noTasks")}</p>
          ) : (
            <ul className="space-y-2">
              {tasks.slice(0, 5).map((task) => (
                <li key={task.id} className="flex items-center gap-2 text-sm">
                  <span className="h-2 w-2 rounded-full bg-primary/50" />
                  <span className={task.status === "overdue" ? "text-red-500" : ""}>{task.title}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">{t("todayHabits")}</h2>
            <Link href="/checkin" className="text-xs text-primary">{t("viewAll")}</Link>
          </div>
          {habits.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noHabits")}</p>
          ) : (
            <ul className="space-y-2">
              {habits.slice(0, 5).map((habit) => {
                const entry = todayHabitEntries.find((e) => e.habit_id === habit.id);
                return (
                  <li key={habit.id} className="flex items-center gap-2 text-sm">
                    <span className={`h-2 w-2 rounded-full ${entry?.completed ? "bg-green-500" : "bg-muted-foreground/30"}`} />
                    <span className={entry?.completed ? "line-through text-muted-foreground" : ""}>{habit.name}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-lg border p-4 bg-primary/5">
        <h2 className="font-semibold mb-2">{t("aiCoach")}</h2>
        {coachMessage ? (
          <p className="text-sm">{coachMessage}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("aiLoading")}</p>
        )}
      </div>

      <div className="flex gap-3">
        <Link href="/tasks" className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          {t("addTask")}
        </Link>
      </div>
    </div>
  );
}