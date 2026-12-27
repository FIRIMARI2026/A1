import { useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowUp,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Loader2,
  Monitor,
  Smartphone,
  Square,
  Tablet,
  Trash2,
} from "lucide-react";
import type { AeroXModelId, AppLanguage } from "../types";
import { UI_COPY } from "../i18n";
import { downloadTextFile, extractHtmlCodeBlock } from "../lib/files";
import { readJsonSafe } from "../lib/api";

interface CodeStudioProps {
  language: AppLanguage;
  code: string;
  onCodeChange: (code: string) => void;
}

export function CodeStudio({ language, code, onCodeChange }: CodeStudioProps) {
  const t = UI_COPY[language];
  const [prompt, setPrompt] = useState("");
  const [viewMode, setViewMode] = useState<"split" | "code" | "preview">("split");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [model, setModel] = useState<AeroXModelId>("gemini-3.5-flash-lite");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const generate = async (overridePrompt?: string) => {
    const taskPrompt = (overridePrompt ?? prompt).trim();
    if (!taskPrompt || isGenerating) return;
    setError(null);
    setIsGenerating(true);
    if (!overridePrompt) setPrompt("");

    const controller = new AbortController();
    abortRef.current = controller;
    let rawStream = "";
    let timedOut = false;
    let idleTimer: number | undefined;
    const resetIdleTimer = () => {
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 45000);
    };
    resetIdleTimer();

    try {
      const resp = await fetch("/api/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: taskPrompt,
          currentCode: overridePrompt ? "" : code,
          model,
          language,
        }),
        signal: controller.signal,
      });

      if (!resp.ok || !resp.body) {
        const errData = await readJsonSafe<{ error?: string }>(resp).catch(() => ({} as { error?: string }));
        throw new Error(errData.error || `Kod yaratishda xatolik (${resp.status}).`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const handleBlock = (rawBlock: string) => {
        const line = rawBlock.split("\n").find((l) => l.startsWith("data: "));
        if (!line) return;
        let payload: { type?: string; text?: string; message?: string };
        try {
          payload = JSON.parse(line.slice(6).trim());
        } catch {
          return;
        }
        if (payload.type === "delta" && payload.text) {
          rawStream += payload.text;
          const extracted = extractHtmlCodeBlock(rawStream);
          if (extracted) onCodeChange(extracted);
        } else if (payload.type === "error") {
          throw new Error(payload.message || "Xatolik yuz berdi.");
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetIdleTimer();
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() || "";
        for (const block of blocks) {
          handleBlock(block);
        }
      }

      if (buffer.trim()) {
        handleBlock(buffer);
      }

      const finalExtracted = extractHtmlCodeBlock(rawStream);
      if (finalExtracted) {
        onCodeChange(finalExtracted);
      } else if (rawStream.trim().startsWith("<")) {
        onCodeChange(rawStream.trim());
      } else if (!rawStream.trim()) {
        throw new Error("Javob bo'sh keldi. Iltimos, qayta urinib ko'ring.");
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError" || timedOut) {
        setError(
          timedOut
            ? "Kod yaratish vaqti tugadi. Qayta urinib ko'ring."
            : err instanceof Error
            ? err.message
            : "Kod yaratib bo'lmadi."
        );
      }
    } finally {
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleCopy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void generate();
    }
  };

  const previewWidthClass =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
      ? "max-w-[768px]"
      : "max-w-full";

  return (
    <div className="flex flex-col h-full min-h-0 px-4 sm:px-6 lg:px-8 py-5 gap-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            {t.codeTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.codeSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Segmented Control */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("code")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "code"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{t.codeTab}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "split"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{t.splitTab}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "preview"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t.previewTab}</span>
            </button>
          </div>

          {viewMode !== "code" && (
            <div className="hidden sm:inline-flex items-center gap-0.5 p-1 rounded-lg bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                title="Desktop"
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewport === "desktop"
                    ? "bg-white dark:bg-[#1E2430] text-[#2563EB]"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("tablet")}
                title="Tablet"
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewport === "tablet"
                    ? "bg-white dark:bg-[#1E2430] text-[#2563EB]"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Tablet className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                title="Mobile"
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewport === "mobile"
                    ? "bg-white dark:bg-[#1E2430] text-[#2563EB]"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {code && (
            <>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#2563EB]/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t.copied : t.copy}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile("aerox-app.html", code, "text/html")}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#2563EB]/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.downloadHtml}</span>
              </button>
              <button
                type="button"
                onClick={() => onCodeChange("")}
                title={t.resetCode}
                className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Prompt Bar */}
      <div className="shrink-0 flex flex-col gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-1.5 focus-within:border-[#2563EB] transition-colors">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value as AeroXModelId)}
            className="h-9 rounded-lg bg-slate-100 dark:bg-[#181C25] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer shrink-0"
          >
            <option value="gemini-4-hydrogen">Kuchli</option>
            <option value="gemini-helium">Standart</option>
            <option value="gemini-3.5-flash-lite">Tez</option>
          </select>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.codePlaceholder}
            className="flex-1 min-w-0 bg-transparent px-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {isGenerating ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>{t.stop}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void generate()}
              disabled={!prompt.trim()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>{t.buildBtn}</span>
            </button>
          )}
        </div>

        {/* Starter Buttons when empty */}
        {!code && !isGenerating && (
          <div className="flex flex-wrap gap-2">
            {t.codeStarters.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => void generate(s.prompt)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div
        className={`flex-1 min-h-0 grid gap-4 ${
          viewMode === "split" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {(viewMode === "code" || viewMode === "split") && (
          <div className="flex flex-col min-h-[280px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900 text-xs text-slate-400">
              <span className="font-mono">index.html</span>
              {isGenerating && (
                <span className="inline-flex items-center gap-1.5 text-[#60A5FA]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{t.thinking}...</span>
                </span>
              )}
            </div>
            <textarea
              value={code}
              onChange={(e) => onCodeChange(e.target.value)}
              spellCheck={false}
              placeholder="<!doctype html>..."
              className="flex-1 w-full resize-none bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
          </div>
        )}

        {(viewMode === "preview" || viewMode === "split") && (
          <div className="flex flex-col min-h-[280px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#12151C] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.previewTab}</span>
              <span className="font-mono tabular-nums">{viewport}</span>
            </div>
            <div className="flex-1 overflow-auto flex justify-center p-2 sm:p-3">
              {code ? (
                <iframe
                  title="AeroX Live Preview"
                  sandbox="allow-scripts"
                  srcDoc={code}
                  className={`w-full h-full min-h-[360px] rounded-xl bg-white border border-slate-200 dark:border-slate-800 transition-all ${previewWidthClass}`}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center max-w-sm px-6">
                  <Code2 className="w-9 h-9 text-slate-400 mb-3" />
                  <p className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.codeTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t.codeSubtitle}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
