"use client";

import { AuthProvider } from "@/lib/supabase/auth-context";
import { SyncProvider } from "@/components/providers/sync-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <SyncProvider>{children}</SyncProvider>
    </AuthProvider>
  );
}