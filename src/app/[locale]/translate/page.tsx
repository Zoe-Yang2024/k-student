"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/supabase/auth-context";
import { getDB } from "@/lib/db/dexie";
import type { Translation as TranslationRecord } from "@/lib/db/schema";
import { nanoid } from "nanoid";

const LANGS = [
  { code: "ko-KR", label: "한국어" },
  { code: "zh-CN", label: "中文" },
  { code: "en-US", label: "English" },
  { code: "ja-JP", label: "日本語" },
];

export default function TranslatePage() {
  const t = useTranslations("translate");
  const { user } = useAuth();

  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [sourceLang, setSourceLang] = useState("ko-KR");
  const [targetLang, setTargetLang] = useState("zh-CN");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<TranslationRecord[]>([]);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (!user) return; loadHistory(); }, [user]);

  async function loadHistory() {
    const db = getDB(user!.id);
    const all = await db.translations.orderBy("created_at").reverse().limit(30).toArray();
    setHistory(all);
  }

  async function handleTranslate() {
    if (!input.trim()) return;
    setLoading(true); setCopied(false);
    try {
      const res = await fetch("/api/translate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input.trim(), source_lang: sourceLang, target_lang: targetLang }),
      });
      const data = await res.json();
      const translated = data.translated || data.error || t("error");
      setOutput(translated);

      const db = getDB(user!.id);
      const now = new Date().toISOString();
      await db.translations.add({ id: nanoid(), user_id: user!.id, source_text: input.trim(), translated_text: translated, source_lang: sourceLang, target_lang: targetLang, created_at: now });
      await loadHistory();
    } catch { setOutput(t("error")); }
    finally { setLoading(false); }
  }

  function handleSwap() {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setInput(output);
    setOutput("");
  }

  async function copyOutput() {
    if (!output) return;
    try { await navigator.clipboard.writeText(output); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { /* fallback */ }
  }

  async function deleteHistoryItem(id: string) {
    const db = getDB(user!.id);
    await db.translations.delete(id);
    await loadHistory();
  }

  async function clearHistory() {
    const db = getDB(user!.id);
    await db.translations.clear();
    setHistory([]);
  }

  if (!user) return <div className="text-center py-20 text-muted-foreground">{t("loginRequired")}</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {/* Language selectors with swap */}
      <div className="flex items-center gap-2">
        <select value={sourceLang} onChange={e => setSourceLang(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background flex-1 max-w-[160px]">
          {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
        <button onClick={handleSwap} className="rounded-md border p-1.5 hover:bg-muted transition-colors" title={t("swap")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 16l-4-4 4-4"/><path d="M17 8l4 4-4 4"/><path d="M3 12h18"/></svg>
        </button>
        <select value={targetLang} onChange={e => setTargetLang(e.target.value)} className="rounded-md border px-2 py-1.5 text-sm bg-background flex-1 max-w-[160px]">
          {LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </div>

      {/* Input & Output */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="relative">
          <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key==="Enter" && e.ctrlKey) handleTranslate(); }}
            placeholder={t("inputPlaceholder")}
            className="w-full h-44 rounded-lg border p-3 text-sm bg-background resize-none focus:ring-1 focus:ring-primary" />
          <p className="text-xs text-muted-foreground mt-1">{input.length} / Ctrl+Enter</p>
        </div>
        <div className="relative rounded-lg border min-h-[176px] bg-muted/30 flex flex-col">
          <div className="flex-1 p-3">
            {loading ? (
              <p className="text-sm text-muted-foreground animate-pulse">{t("translating")}</p>
            ) : output ? (
              <p className="text-sm whitespace-pre-wrap">{output}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{t("outputPlaceholder")}</p>
            )}
          </div>
          {output && (
            <div className="flex justify-end p-2 border-t">
              <button onClick={copyOutput} className="rounded px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                {copied ? t("copied") : t("copy")}
              </button>
            </div>
          )}
        </div>
      </div>

      <button onClick={handleTranslate} disabled={loading||!input.trim()}
        className="rounded-md bg-primary px-6 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
        {loading ? t("translating") : t("translate")}
      </button>

      {/* History */}
      {history.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{t("history")}</h2>
            <button onClick={clearHistory} className="text-xs text-muted-foreground hover:text-red-500">{t("clearHistory")}</button>
          </div>
          <div className="space-y-1">
            {history.slice(0,15).map(item => (
              <div key={item.id} className="rounded-lg border p-3 relative group">
                <div className="flex gap-2 items-start">
                  <p className="text-sm flex-1 text-muted-foreground">{item.source_text}</p>
                  <button onClick={() => deleteHistoryItem(item.id)} className="text-xs text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                </div>
                <p className="text-sm text-primary mt-1">{item.translated_text}</p>
                <p className="text-xs text-muted-foreground mt-1.5">{item.source_lang} → {item.target_lang}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
