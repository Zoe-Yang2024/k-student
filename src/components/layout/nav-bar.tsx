"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useAuth } from "@/lib/supabase/auth-context";
import { SyncStatus } from "@/components/sync-status";

export function NavBar() {
  const t = useTranslations("common");
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  const links = [
    { href: "/", label: t("dashboard"), exact: true },
    { href: "/tasks", label: t("tasks") },
    { href: "/time", label: t("time") },
    { href: "/accounting", label: t("accounting") },
    { href: "/translate", label: t("translate") },
    { href: "/checkin", label: t("checkin") },
  ];

  return (
    <nav className="overflow-x-auto sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-14 items-center px-4 justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-bold text-lg">
            {t("appName")}
          </Link>
          <div className="flex gap-1">
            {links.map((link) => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 text-sm rounded-md transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <SyncStatus />
          {user ? (
            <>
              <span className="text-sm text-muted-foreground">{user.email}</span>
              <button
                onClick={signOut}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {t("logout")}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {t("login")}
              </Link>
              <Link
                href="/auth/register"
                className="text-sm rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:bg-primary/90"
              >
                {t("register")}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}