import { useState } from "react";
import { Check, Copy, Loader2, PenLine, Volume2 } from "lucide-react";
import type { AppLanguage } from "../types";
import { UI_COPY } from "../i18n";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface WriterStudioProps {
  language: AppLanguage;
}

const TARGET_LANGUAGES = [
  "Uzbek",
  "English",
  "Russian",
  "Turkish",
  "Korean",
  "Arabic",
  "German",
  "French",
  "Spanish",
  "Japanese",
];

const WRITE_TASKS = [
  { id: "blog", label: "Blog maqola" },
  { id: "telegram", label: "Telegram post" },
  { id: "email", label: "Professional email" },
  { id: "essay", label: "Tahliliy esse" },
  { id: "rewrite", label: "Chiroyli qayta yozish" },
  { id: "grammar", label: "Imlo tuzatish" },
  { id: "shorten", label: "Qisqartirish" },
];

const TONES = [
  { id: "natural", label: "Tabiiy" },
  { id: "professional", label: "Rasmiy" },
  { id: "friendly", label: "Do'stona" },
  { id: "persuasive", label: "Ishontiruvchi" },
  { id: "academic", label: "Ilmiy" },
];

export function WriterStudio({ language }: WriterStudioProps) {
  const t = UI_COPY[language];
  const [mode, setMode] = useState<"translate" | "write">("translate");
  const [sourceText, setSourceText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [targetLang, setTargetLang] = useState("English");
  const [writeTask, setWriteTask] = useState("blog");
  const [tone, setTone] = useState("natural");
  const [length, setLength] = useState("medium");
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTask = async () => {
    if (!sourceText.trim() || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const resp = await fetch("/api/writer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: mode === "translate" ? "translate" : writeTask,
          text: sourceText,
          targetLang,
          tone,
          length,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Bajarishda xatolik.");
      setOutputText(data.text || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  const speakOutput = async () => {
    if (!outputText.trim() || isSpeaking) return;
    setIsSpeaking(true);
    try {
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          text: outputText.slice(0, 1800),
          voice: "Kore",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Ovoz xatosi.");
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audio.onended = () => setIsSpeaking(false);
      await audio.play();
    } catch {
      setIsSpeaking(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            {t.writerTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.writerSubtitle}
          </p>
        </div>

        {/* Mode & Options Row */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMode("translate")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                mode === "translate"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t.translateMode}
            </button>
            <button
              type="button"
              onClick={() => setMode("write")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                mode === "write"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t.writeMode}
            </button>
          </div>

          {mode === "translate" ? (
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] px-3 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {TARGET_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          ) : (
            <>
              <select
                value={writeTask}
                onChange={(e) => setWriteTask(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] px-3 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {WRITE_TASKS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] px-3 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="short">Qisqa</option>
                <option value="medium">O'rtacha</option>
                <option value="detailed">Batafsil</option>
              </select>
            </>
          )}

          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] px-3 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            {TONES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] overflow-hidden min-h-[340px]">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
              {mode === "translate" ? "Asl matn" : "Mavzu yoki qoralama"}
            </div>
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={
                mode === "translate"
                  ? "Tarjima qilinadigan matnni shu yerga kiriting..."
                  : "Nima haqida yozish kerakligini yozing..."
              }
              className="flex-1 w-full resize-none bg-transparent p-4 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {sourceText.length}
              </span>
              <button
                type="button"
                onClick={() => void runTask()}
                disabled={isLoading || !sourceText.trim()}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <PenLine className="w-3.5 h-3.5" />
                )}
                <span>{t.runBtn}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] overflow-hidden min-h-[340px]">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500">Natija</span>
              {outputText && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void speakOutput()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{isSpeaking ? "..." : t.readAloud}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(outputText);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.copied : t.copy}</span>
                  </button>
                </div>
              )}
            </div>
            <div className="flex-1 p-4 overflow-auto">
              {isLoading ? (
                <div className="flex items-center justify-center h-full text-slate-500 gap-2 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                  <span>{t.thinking}...</span>
                </div>
              ) : outputText ? (
                mode === "translate" ? (
                  <p className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                    {outputText}
                  </p>
                ) : (
                  <MarkdownRenderer
                    content={outputText}
                    copyLabel={t.copy}
                    copiedLabel={t.copied}
                  />
                )
              ) : (
                <p className="text-xs text-slate-400 py-8 text-center">
                  {t.writerSubtitle}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
