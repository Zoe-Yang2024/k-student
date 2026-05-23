import Dexie, { type Table } from "dexie";

export interface Task {
  id?: number;
  userId: string;
  title: string;
  description?: string;
  category: "study" | "work" | "life" | "rest";
  priority: "urgentImportant" | "notUrgentImportant" | "urgentNotImportant" | "notUrgentNotImportant";
  deadline?: Date;
  estimatedTime?: number; // minutes
  actualTime?: number; // minutes
  status: "pending" | "inProgress" | "completed" | "cancelled";
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  serverId?: string;
  deleted?: boolean;
}

export interface TimeEntry {
  id?: number;
  userId: string;
  taskId?: number;
  description: string;
  startTime: Date;
  endTime?: Date;
  duration?: number; // minutes
  category: "study" | "work" | "life" | "rest";
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  serverId?: string;
  deleted?: boolean;
}

export interface Transaction {
  id?: number;
  userId: string;
  amount: number;
  currency: "KRW" | "CNY" | "USD";
  type: "income" | "expense";
  category: string;
  description?: string;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  serverId?: string;
  deleted?: boolean;
}

export interface Translation {
  id?: number;
  userId: string;
  originalText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  context?: string;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  serverId?: string;
  deleted?: boolean;
}

export interface Habit {
  id?: number;
  userId: string;
  name: string;
  description?: string;
  frequency: "daily" | "weekly" | "monthly";
  targetCount: number;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  serverId?: string;
  deleted?: boolean;
}

export interface HabitEntry {
  id?: number;
  userId: string;
  habitId: number;
  date: Date;
  completed: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  serverId?: string;
  deleted?: boolean;
}

class KStudentDB extends Dexie {
  tasks!: Table<Task>;
  timeEntries!: Table<TimeEntry>;
  transactions!: Table<Transaction>;
  translations!: Table<Translation>;
  habits!: Table<Habit>;
  habitEntries!: Table<HabitEntry>;

  constructor() {
    super("kstudent");
    this.version(1).stores({
      tasks: "++id, userId, category, priority, status, deadline, syncedAt",
      timeEntries: "++id, userId, taskId, category, startTime, syncedAt",
      transactions: "++id, userId, type, category, date, syncedAt",
      translations: "++id, userId, sourceLang, targetLang, createdAt, syncedAt",
      habits: "++id, userId, frequency, syncedAt",
      habitEntries: "++id, userId, habitId, date, syncedAt",
    });
  }
}

export const db = new KStudentDB();