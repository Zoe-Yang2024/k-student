import { getDB } from "./dexie";
import type { SupabaseClient } from "@supabase/supabase-js";

// ── Types ──────────────────────────────────────────────

export type SyncableTable = "tasks" | "timeEntries" | "transactions" | "habits" | "habitEntries";

interface TableMeta {
  dexieName: SyncableTable;
  supabaseName: string;
}

const TABLE_MAP: Record<SyncableTable, TableMeta> = {
  tasks:          { dexieName: "tasks",          supabaseName: "tasks" },
  timeEntries:    { dexieName: "timeEntries",    supabaseName: "time_entries" },
  transactions:   { dexieName: "transactions",   supabaseName: "transactions" },
  habits:         { dexieName: "habits",         supabaseName: "habits" },
  habitEntries:   { dexieName: "habitEntries",   supabaseName: "habit_entries" },
};

const STRIP_FIELDS = new Set(["synced_at", "server_id", "deleted"]);

// ── Sync Service ──────────────────────────────────────

export class SyncService {
  private supabase: SupabaseClient;
  private userId: string;

  constructor(supabase: SupabaseClient, userId: string) {
    this.supabase = supabase;
    this.userId = userId;
  }

  // ── Factory ────────────────────────────────────────────

  /**
   * Create a SyncService if Supabase env vars are configured.
   * Returns null in offline-only / missing-key scenarios.
   */
  static tryCreate(userId: string): SyncService | null {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createClient } = require("@supabase/supabase-js");
      return new SyncService(
        createClient(url, key, {
          auth: { persistSession: true, autoRefreshToken: true },
          realtime: { params: { eventsPerSecond: 1 } },
        }),
        userId
      );
    } catch {
      return null;
    }
  }

  // ── Pull: fetch remote changes since last sync ────────

  private async pullChanges(table: SyncableTable, since: string): Promise<Record<string, unknown>[]> {
    const meta = TABLE_MAP[table];
    const { data, error } = await this.supabase
      .from(meta.supabaseName)
      .select("*")
      .eq("user_id", this.userId)
      .gt("updated_at", since);

    if (error) {
      console.error(`[sync] pull ${table}:`, error);
      return [];
    }
    return (data ?? []) as Record<string, unknown>[];
  }

  // ── Push: upload local unsynced records ────────────────

  private async pushChanges(table: SyncableTable): Promise<number> {
    const meta = TABLE_MAP[table];
    const db = getDB(this.userId);
    const dexieTable = (db as any)[meta.dexieName];

    const all = await dexieTable.toArray();
    const toSync = all.filter((r: any) => !r.synced_at || r.deleted);
    let pushed = 0;

    for (const record of toSync) {
      try {
        if (record.deleted) {
          if (record.server_id) {
            await this.supabase.from(meta.supabaseName).delete().eq("id", record.server_id);
          }
          await dexieTable.delete(record.id);
          pushed++;
          continue;
        }

        const row = this.stripMeta(record);

        if (record.server_id) {
          const { error } = await this.supabase
            .from(meta.supabaseName)
            .update({ ...row, updated_at: new Date().toISOString() })
            .eq("id", record.server_id);
          if (!error) {
            await dexieTable.update(record.id, { synced_at: new Date().toISOString() });
            pushed++;
          }
        } else {
          const { id, user_id, ...insertRow } = row;
          const { data, error } = await this.supabase
            .from(meta.supabaseName)
            .insert({ ...insertRow, user_id: this.userId })
            .select("id")
            .single();

          if (data && !error) {
            await dexieTable.update(record.id, {
              server_id: data.id,
              synced_at: new Date().toISOString(),
            });
            pushed++;
          }
        }
      } catch (err) {
        console.error(`[sync] push ${table} record:`, err);
      }
    }
    return pushed;
  }

  // ── Full sync: pull → merge → push ─────────────────────

  async sync(table: SyncableTable): Promise<{ pulled: number; pushed: number }> {
    const meta = TABLE_MAP[table];
    const db = getDB(this.userId);
    const dexieTable = (db as any)[meta.dexieName];

    try {
      const all = await dexieTable.toArray();
      const syncedRecords = all.filter((r: any) => r.synced_at);
      const lastSyncedAt = syncedRecords.length > 0
        ? syncedRecords.reduce((max: string, r: any) => r.synced_at > max ? r.synced_at : max, "1970-01-01")
        : "1970-01-01";

      const remoteChanges = await this.pullChanges(table, lastSyncedAt);
      let pulled = 0;

      for (const remote of remoteChanges) {
        const serverId = remote.id as string;
        const local = all.find((r: any) => r.server_id === serverId);
        if (local) {
          await dexieTable.update(local.id, { ...remote, synced_at: new Date().toISOString() });
        } else if (!all.find((r: any) => r.id === remote.id)) {
          await dexieTable.put({ ...remote, server_id: serverId, synced_at: new Date().toISOString() });
        }
        pulled++;
      }

      const pushed = await this.pushChanges(table);
      return { pulled, pushed };
    } catch (err) {
      console.error(`[sync] ${table}:`, err);
      return { pulled: 0, pushed: 0 };
    }
  }

  async syncAll(): Promise<{
    tables: Record<string, { pulled: number; pushed: number }>;
    ok: boolean;
  }> {
    const tables: SyncableTable[] = ["tasks", "timeEntries", "transactions", "habits", "habitEntries"];
    const results: Record<string, { pulled: number; pushed: number }> = {};

    for (const t of tables) {
      results[t] = await this.sync(t);
    }

    return { tables: results, ok: true };
  }

  // ── Realtime ───────────────────────────────────────────

  subscribeRealtime(table: SyncableTable, onData: (payload: any) => void) {
    const meta = TABLE_MAP[table];
    if (!this.supabase.realtime) return null;

    const channel = this.supabase
      .channel(`sync-${meta.supabaseName}-${this.userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: meta.supabaseName,
          filter: `user_id=eq.${this.userId}`,
        },
        (payload) => onData({ syncTable: table, ...payload })
      )
      .subscribe();

    return channel;
  }

  // ── Helpers ────────────────────────────────────────────

  private stripMeta(record: Record<string, unknown>): Record<string, unknown> {
    const row: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      if (!STRIP_FIELDS.has(k)) row[k] = v;
    }
    return row;
  }
}