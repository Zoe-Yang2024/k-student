import Dexie, { type Table } from "dexie";
import type { Task, TimeEntry, Transaction, Translation, Habit, HabitEntry } from "./schema";

class StudentDB extends Dexie {
  tasks!: Table<Task, string>;
  timeEntries!: Table<TimeEntry, string>;
  transactions!: Table<Transaction, string>;
  translations!: Table<Translation, string>;
  habits!: Table<Habit, string>;
  habitEntries!: Table<HabitEntry, string>;

  constructor(userId: string) {
    super(`kstudent_${userId}`);
    this.version(1).stores({
      tasks: "id, user_id, category, priority, status, due_date, created_at",
      timeEntries: "id, user_id, task_id, category, start_time, created_at",
      transactions: "id, user_id, type, category, date, created_at",
      translations: "id, user_id, source_lang, target_lang, created_at",
      habits: "id, user_id, frequency, status, created_at",
      habitEntries: "id, habit_id, user_id, entry_date, created_at",
    });
  }
}

// DB instances keyed by userId (lazy initialization)
const dbInstances = new Map<string, StudentDB>();

export function getDB(userId: string): StudentDB {
  if (!dbInstances.has(userId)) {
    dbInstances.set(userId, new StudentDB(userId));
  }
  return dbInstances.get(userId)!;
}

// For backward compatibility with existing sync service
export { StudentDB as KStudentDB };