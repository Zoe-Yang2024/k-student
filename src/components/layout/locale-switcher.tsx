"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const localeLabels: Record<string, string> = {
  "zh-CN": "中文",
  "ko-KR": "한국어",
  "en-US": "EN",
};

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="flex rounded-lg border bg-card shadow-sm overflow-hidden">
        {routing.locales.map((l) => (
          <button
            key={l}
            onClick={() => {
              router.replace(pathname, { locale: l });
            }}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              locale === l
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {localeLabels[l]}
          </button>
        ))}
      </div>
    </div>
  );
}