"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from "react";
import { useAuth } from "@/lib/supabase/auth-context";
import { SyncService, type SyncableTable } from "@/lib/db/sync";

// ── Types ──────────────────────────────────────────────

export type SyncState = "idle" | "syncing" | "online" | "error" | "offline";

interface SyncContextValue {
  state: SyncState;
  lastSync: Date | null;
  pullCount: number;
  pushCount: number;
  syncNow: () => Promise<void>;
}

const SyncContext = createContext<SyncContextValue>({
  state: "idle",
  lastSync: null,
  pullCount: 0,
  pushCount: 0,
  syncNow: async () => {},
});

// ── Provider ────────────────────────────────────────────

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<SyncState>("idle");
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [pullCount, setPullCount] = useState(0);
  const [pushCount, setPushCount] = useState(0);
  const syncServiceRef = useRef<SyncService | null>(null);
  const channelsRef = useRef<any[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Create SyncService when user logs in
  useEffect(() => {
    if (!user?.id || authLoading) return;
    const srv = SyncService.tryCreate(user.id);
    syncServiceRef.current = srv;
    if (!srv) setState("offline");
  }, [user?.id, authLoading]);

  // Apply realtime changes to local DB
  const applyRealtimeChange = useCallback(
    async (payload: any) => {
      if (!user?.id) return;
      const { getDB } = await import("@/lib/db/dexie");
      const db = getDB(user.id);
      const tableMap: Record<string, string> = {
        tasks: "tasks",
        time_entries: "timeEntries",
        transactions: "transactions",
        habits: "habits",
        habit_entries: "habitEntries",
      };

      const dexieName = tableMap[payload.syncTable] as SyncableTable | undefined;
      if (!dexieName) return;
      const dexieTable = (db as any)[dexieName];
      if (!dexieTable) return;

      const row = payload.new || payload.old;
      if (!row) return;
      const serverId = row.id;

      if (payload.eventType === "DELETE") {
        const local = await dexieTable.where("server_id").equals(serverId).first();
        if (local) await dexieTable.delete(local.id);
      } else {
        const local = await dexieTable.where("server_id").equals(serverId).first();
        const now = new Date().toISOString();
        if (local) {
          await dexieTable.update(local.id, { ...row, synced_at: now });
        } else {
          await dexieTable.put({ ...row, server_id: serverId, synced_at: now });
        }
      }
    },
    [user?.id]
  );

  // Realtime subscriptions
  useEffect(() => {
    const srv = syncServiceRef.current;
    if (!srv) return;

    const tables: SyncableTable[] = ["tasks", "timeEntries", "transactions", "habits", "habitEntries"];
    const channels = tables.map((t) => srv.subscribeRealtime(t, applyRealtimeChange));
    channelsRef.current = channels;

    return () => {
      channels.forEach((c) => {
        try { c?.unsubscribe(); } catch {}
      });
    };
  }, [syncServiceRef.current, applyRealtimeChange]);

  // Auto-sync every 30s + initial sync
  useEffect(() => {
    const srv = syncServiceRef.current;
    if (!srv) return;

    doSync(srv);

    timerRef.current = setInterval(() => {
      doSync(srv);
    }, 30_000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [syncServiceRef.current]);

  const doSync = async (srv: SyncService) => {
    setState("syncing");
    try {
      const result = await srv.syncAll();
      let totalPull = 0, totalPush = 0;
      for (const t of Object.values(result.tables)) {
        totalPull += t.pulled;
        totalPush += t.pushed;
      }
      setPullCount((p) => p + totalPull);
      setPushCount((p) => p + totalPush);
      setLastSync(new Date());
      setState("online");
    } catch {
      setState("error");
    }
  };

  const syncNow = useCallback(async () => {
    const srv = syncServiceRef.current;
    if (srv) await doSync(srv);
  }, []);

  return (
    <SyncContext.Provider value={{ state, lastSync, pullCount, pushCount, syncNow }}>
      {children}
    </SyncContext.Provider>
  );
}

// ── Hook ────────────────────────────────────────────────

export function useSync() {
  return useContext(SyncContext);
}