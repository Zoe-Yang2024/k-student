"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/supabase/auth-context";
import { getDB } from "@/lib/db/dexie";
import type { Task } from "@/lib/db/schema";
import { nanoid } from "nanoid";
import { Sparkles } from "lucide-react";

export default function TasksPage() {
  const t = useTranslations("tasks");
  const { user } = useAuth();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("study");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const categories = ["study", "work", "personal", "health"];
  const priorities = ["low", "medium", "high"];

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    loadTasks();
  }, [user]);

  async function loadTasks() {
    const db = getDB(user!.id);
    const all = await db.tasks.orderBy("created_at").reverse().toArray();
    setTasks(all);
    setLoading(false);
  }

  async function handleAdd() {
    if (!title.trim()) return;
    const db = getDB(user!.id);
    const now = new Date().toISOString();
    await db.tasks.add({
      id: nanoid(),
      user_id: user!.id,
      title: title.trim(),
      status: "pending" as const,
      priority,
      category,
      due_date: dueDate || null,
      estimated_minutes: null,
      actual_minutes: null,
      created_at: now,
      updated_at: now,
    });
    setTitle("");
    setDueDate("");
    await loadTasks();
  }

  async function handleAIAdd() {
    if (!aiInput.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/tasks/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: aiInput.trim() }),
      });
      if (!res.ok) throw new Error("parse failed");
      const parsed = await res.json();
      const db = getDB(user!.id);
      const now = new Date().toISOString();
      await db.tasks.add({
        id: nanoid(),
        user_id: user!.id,
        title: parsed.title || aiInput.trim(),
        status: "pending" as const,
        priority: parsed.priority || "medium",
        category: parsed.category || "study",
        due_date: parsed.deadline || null,
        estimated_minutes: parsed.estimatedMinutes || null,
        actual_minutes: null,
        created_at: now,
        updated_at: now,
      });
      setAiInput("");
      await loadTasks();
    } catch {
      // fallback: add as plain task
      const db = getDB(user!.id);
      const now = new Date().toISOString();
      await db.tasks.add({
        id: nanoid(),
        user_id: user!.id,
        title: aiInput.trim(),
        status: "pending" as const,
        priority: "medium",
        category: "study",
        due_date: null,
        estimated_minutes: null,
        actual_minutes: null,
        created_at: now,
        updated_at: now,
      });
      setAiInput("");
      await loadTasks();
    } finally {
      setAiLoading(false);
    }
  }

  async function toggleTask(task: Task) {
    const db = getDB(user!.id);
    await db.tasks.update(task.id, {
      status: task.status === "completed" ? "pending" : "completed",
      updated_at: new Date().toISOString(),
    });
    await loadTasks();
  }

  async function deleteTask(id: string) {
    const db = getDB(user!.id);
    await db.tasks.delete(id);
    await loadTasks();
  }

  const pending = tasks.filter((t) => t.status !== "completed");
  const completed = tasks.filter((t) => t.status === "completed");

  if (!user) {
    return <div className="text-center py-20 text-muted-foreground">{t("loginRequired")}</div>;
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-32 rounded bg-muted" />
        <div className="h-64 rounded-lg bg-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {/* AI Smart Input */}
      <div className="rounded-lg border p-4 space-y-2 bg-gradient-to-r from-primary/5 to-transparent">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Sparkles className="h-4 w-4" />
          {t("aiSmartInput")}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAIAdd()}
            placeholder={t("aiPlaceholder")}
            className="flex-1 rounded-md border px-3 py-2 text-sm bg-background"
            disabled={aiLoading}
          />
          <button
            onClick={handleAIAdd}
            disabled={aiLoading || !aiInput.trim()}
            className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {aiLoading ? t("aiParsing") : t("aiAdd")}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">{t("aiHint")}</p>
      </div>

      {/* Manual Input */}
      <div className="rounded-lg border p-4 space-y-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder={t("placeholder")}
          className="w-full rounded-md border px-3 py-2 text-sm bg-background"
        />
        <div className="flex flex-wrap gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background">
            {categories.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background">
            {priorities.map((p) => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}
          </select>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background" />
          <button onClick={handleAdd} className="rounded-md bg-primary px-4 py-1.5 text-sm text-primary-foreground hover:bg-primary/90">
            {t("add")}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="font-semibold">{t("pending")} ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          pending.map((task) => (
            <div key={task.id} className="flex items-center gap-3 rounded-lg border p-3">
              <button onClick={() => toggleTask(task)} className="h-5 w-5 rounded border flex-shrink-0 hover:border-primary" />
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{task.title}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`category.${task.category}`)} · {t(`priority.${task.priority}`)}
                  {task.due_date && ` · ${task.due_date}`}
                  {task.estimated_minutes && ` · ${task.estimated_minutes}min`}
                </p>
              </div>
              <button onClick={() => deleteTask(task.id)} className="text-xs text-muted-foreground hover:text-red-500">{t("delete")}</button>
            </div>
          ))
        )}
      </div>

      {completed.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold text-muted-foreground">{t("completed")} ({completed.length})</h2>
          {completed.map((task) => (
            <div key={task.id} className="flex items-center gap-3 rounded-lg border p-3 opacity-60">
              <button onClick={() => toggleTask(task)} className="h-5 w-5 rounded border flex-shrink-0 bg-primary/20" />
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate line-through">{task.title}</p>
                <p className="text-xs text-muted-foreground">{t(`category.${task.category}`)}</p>
              </div>
              <button onClick={() => deleteTask(task.id)} className="text-xs text-muted-foreground hover:text-red-500">{t("delete")}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}