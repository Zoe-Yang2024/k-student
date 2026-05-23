import Dexie, { type EntityTable } from "dexie";

export interface Task {
  id?: number;
  title: string;
  description: string;
  category: "study" | "work" | "life" | "rest";
  priority: "urgentImportant" | "notUrgentImportant" | "urgentNotImportant" | "notUrgentNotImportant";
  deadline: string | null;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  status: "todo" | "doing" | "done";
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  tags: string[];
}

export interface TimeEntry {
  id?: number;
  taskId: number | null;
  category: "study" | "work" | "life" | "rest";
  startTime: string;
  endTime: string | null;
  durationMinutes: number;
  notes: string;
}

export interface Transaction {
  id?: number;
  amount: number;
  currency: string;
  category: "food" | "study" | "transport" | "living" | "entertainment";
  merchant: string;
  note: string;
  date: string;
}

export interface TranslationRecord {
  id?: number;
  sourceText: string;
  targetText: string;
  sourceLang: string;
  targetLang: string;
  saved: boolean;
  createdAt: string;
}

export interface Habit {
  id?: number;
  name: string;
  category: string;
  frequency: "daily" | "weekly";
  reminderTime: string | null;
}

export interface HabitEntry {
  id?: number;
  habitId: number;
  date: string;
  completed: boolean;
}

const db = new Dexie("kstudent") as Dexie & {
  tasks: EntityTable<Task, "id">;
  timeEntries: EntityTable<TimeEntry, "id">;
  transactions: EntityTable<Transaction, "id">;
  translations: EntityTable<TranslationRecord, "id">;
  habits: EntityTable<Habit, "id">;
  habitEntries: EntityTable<HabitEntry, "id">;
};

db.version(1).stores({
  tasks: "++id, category, priority, status, deadline, createdAt",
  timeEntries: "++id, taskId, category, startTime",
  transactions: "++id, amount, category, date",
  translations: "++id, saved, createdAt",
  habits: "++id, category, frequency",
  habitEntries: "++id, habitId, date, [habitId+date]",
});

export { db };