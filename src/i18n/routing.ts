export const routing = {
  locales: ["zh-CN", "ko-KR", "en-US"] as const,
  defaultLocale: "zh-CN" as const,
};

export type Locale = (typeof routing.locales)[number];