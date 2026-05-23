// Database schema types for IndexedDB

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  category: string;
  priority: string;
  status: "pending" | "in_progress" | "completed" | "cancelled" | "overdue";
  due_date: string | null;
  estimated_minutes: number | null;
  actual_minutes: number | null;
  created_at: string;
  updated_at: string;
  synced_at?: string;
  server_id?: string;
  deleted?: boolean;
}

export interface TimeEntry {
  id: string;
  user_id: string;
  task_id?: string;
  description: string;
  category: string;
  start_time: string;
  end_time: string | null;
  duration_minutes: number;
  created_at: string;
  synced_at?: string;
  server_id?: string;
  deleted?: boolean;
}

export interface Transaction {
  id: string;
  user_id: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  description: string;
  date: string;
  created_at: string;
  synced_at?: string;
  server_id?: string;
  deleted?: boolean;
}

export interface Translation {
  id: string;
  user_id: string;
  source_text: string;
  translated_text: string;
  source_lang: string;
  target_lang: string;
  created_at: string;
  synced_at?: string;
  server_id?: string;
  deleted?: boolean;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  frequency: "daily" | "weekly" | "monthly";
  status: "active" | "inactive";
  created_at: string;
  synced_at?: string;
  server_id?: string;
  deleted?: boolean;
}

export interface HabitEntry {
  id: string;
  habit_id: string;
  user_id: string;
  entry_date: string;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
  synced_at?: string;
  server_id?: string;
  deleted?: boolean;
}