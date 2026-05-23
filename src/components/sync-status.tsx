"use client";

import { useSync } from "@/components/providers/sync-provider";

export function SyncStatus() {
  const { state, lastSync } = useSync();

  if (state === "idle" || state === "offline") return null;

  const colors: Record<string, string> = {
    syncing: "bg-yellow-400",
    online: "bg-green-400",
    error: "bg-red-400",
  };

  const labels: Record<string, string> = {
    syncing: "Syncing...",
    online: "Synced",
    error: "Sync error",
  };

  const timeAgo = lastSync
    ? Math.round((Date.now() - lastSync.getTime()) / 1000)
    : 0;

  const timeLabel = timeAgo < 60
    ? "just now"
    : timeAgo < 3600
    ? `${Math.floor(timeAgo / 60)}m ago`
    : `${Math.floor(timeAgo / 3600)}h ago`;

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={`inline-block w-2 h-2 rounded-full ${colors[state] || "bg-gray-400"}`} />
      <span>{labels[state] || state}</span>
      <span className="opacity-50">{lastSync ? timeLabel : ""}</span>
    </div>
  );
}