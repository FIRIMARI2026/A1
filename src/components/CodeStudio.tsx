import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import JSZip from "jszip";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileText,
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

interface PreviewError {
  message: string;
  line?: number;
}

interface SplitParts {
  html: string;
  css: string;
  js: string;
}

function splitHtmlDocument(doc: string): SplitParts {
  const cssMatches = Array.from(doc.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi));
  const css = cssMatches.map((m) => m[1].trim()).filter(Boolean).join("\n\n");
  const jsMatches = Array.from(doc.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi));
  const js = jsMatches.map((m) => m[1].trim()).filter(Boolean).join("\n\n");

  const bodyMatch = doc.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyRaw = bodyMatch ? bodyMatch[1] : doc;
  const html = bodyRaw
    .replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .trim();

  return { html, css, js };
}

function buildStaticChecks(code: string): PreviewError[] {
  const warnings: PreviewError[] = [];
  if (!code.trim()) return warnings;

  const openScripts = (code.match(/<script\b/gi) || []).length;
  const closeScripts = (code.match(/<\/script>/gi) || []).length;
  if (openScripts !== closeScripts) {
    warnings.push({
      message: `Yopilmagan <script> tegi (${openScripts} ochilgan / ${closeScripts} yopilgan)`,
    });
  }

  const openStyles = (code.match(/<style\b/gi) || []).length;
  const closeStyles = (code.match(/<\/style>/gi) || []).length;
  if (openStyles !== closeStyles) {
    warnings.push({
      message: `Yopilmagan <style> tegi (${openStyles} ochilgan / ${closeStyles} yopilgan)`,
    });
  }

  const jsBlocks = Array.from(code.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi));
  for (const m of jsBlocks) {
    const src = m[1] || "";
    let braces = 0;
    let parens = 0;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === "{") braces++;
      else if (ch === "}") braces--;
      else if (ch === "(") parens++;
      else if (ch === ")") parens--;
    }
    if (braces !== 0) {
      warnings.push({ message: "JavaScript blokida qavslar {} muvozanati buzilgan." });
    }
    if (parens !== 0) {
      warnings.push({ message: "JavaScript blokida () qavslar muvozanati buzilgan." });
    }
  }
  return warnings;
}

function injectErrorCatcher(html: string): string {
  const catcher = `<script>(function(){
    var send = function(msg, line){ try{ parent.postMessage({__aerox_preview_err:true, message:String(msg||'Xato'), line:line||undefined}, '*'); }catch(e){} };
    window.addEventListener('error', function(e){ send(e.message || 'Runtime xato', e.lineno); });
    window.addEventListener('unhandledrejection', function(e){ send((e.reason && e.reason.message) || String(e.reason || 'Promise xato')); });
  })();</script>`;

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n${catcher}`);
  }
  return `${catcher}\n${html}`;
}

export function CodeStudio({ language, code, onCodeChange }: CodeStudioProps) {
  const t = UI_COPY[language];
  const [prompt, setPrompt] = useState("");
  const [viewMode, setViewMode] = useState<"split" | "code" | "preview">("split");
  const [editorTab, setEditorTab] = useState<"all" | "html" | "css" | "js">("all");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [model, setModel] = useState<AeroXModelId>("gemini-3.5-flash-lite");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runtimeErrors, setRuntimeErrors] = useState<PreviewError[]>([]);
  const [downloadMenu, setDownloadMenu] = useState(false);
  const downloadRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const staticWarnings = useMemo(() => buildStaticChecks(code), [code]);
  const splitParts = useMemo(() => splitHtmlDocument(code), [code]);
  const srcDocWithCatcher = useMemo(() => (code ? injectErrorCatcher(code) : ""), [code]);

  const allErrors = useMemo(
    () => [...staticWarnings, ...runtimeErrors].slice(0, 6),
    [staticWarnings, runtimeErrors]
  );

  // Clear runtime errors whenever code changes
  useEffect(() => {
    setRuntimeErrors([]);
  }, [code]);

  // Listen for runtime errors posted by the sandboxed iframe
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data;
      if (data && data.__aerox_preview_err) {
        setRuntimeErrors((prev) => {
          if (prev.some((x) => x.message === data.message && x.line === data.line)) {
            return prev;
          }
          return [...prev.slice(-4), { message: String(data.message), line: data.line }];
        });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Close download dropdown on outside click (never uses a fixed blocking overlay)
  useEffect(() => {
    if (!downloadMenu) return;
    const onDown = (e: MouseEvent) => {
      if (downloadRef.current && !downloadRef.current.contains(e.target as Node)) {
        setDownloadMenu(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [downloadMenu]);

  const generate = async (overridePrompt?: string) => {
    const taskPrompt = (overridePrompt ?? prompt).trim();
    if (!taskPrompt || isGenerating) return;
    setError(null);
    setRuntimeErrors([]);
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
        const lines = rawBlock.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          let payload: { type?: string; text?: string; message?: string };
          try {
            payload = JSON.parse(line.slice(5).trim());
          } catch {
            continue;
          }
          if (payload.type === "delta" && payload.text) {
            rawStream += payload.text;
            const extracted = extractHtmlCodeBlock(rawStream);
            if (extracted) onCodeChange(extracted);
          } else if (payload.type === "error") {
            throw new Error(payload.message || "Xatolik yuz berdi.");
          }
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

  const handleDownloadZip = async () => {
    if (!code) return;
    setDownloadMenu(false);
    const zip = new JSZip();
    zip.file("index.html", code);
    if (splitParts.css) zip.file("styles.css", splitParts.css);
    if (splitParts.js) zip.file("script.js", splitParts.js);
    zip.file(
      "README.md",
      `# AeroX Code Studio Loyihasi\n\n- \`index.html\` — mustaqil ishga tushuvchi to'liq fayl\n${splitParts.css ? "- `styles.css` — ajratilgan CSS stillar\n" : ""}${splitParts.js ? "- `script.js` — ajratilgan JavaScript kodi\n" : ""}`
    );
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aerox-project.zip";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMd = () => {
    if (!code) return;
    setDownloadMenu(false);
    const md = [
      "# AeroX Code Studio Eksporti",
      "",
      "## index.html",
      "```html",
      code,
      "```",
      splitParts.css ? `\n## styles.css\n\`\`\`css\n${splitParts.css}\n\`\`\`` : "",
      splitParts.js ? `\n## script.js\n\`\`\`js\n${splitParts.js}\n\`\`\`` : "",
    ]
      .filter(Boolean)
      .join("\n");
    downloadTextFile("aerox-code.md", md, "text/markdown;charset=utf-8");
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

  const activeEditorValue =
    editorTab === "all"
      ? code
      : editorTab === "html"
      ? splitParts.html
      : editorTab === "css"
      ? splitParts.css
      : splitParts.js;

  return (
    <div className="flex flex-col h-full min-h-0 px-3 sm:px-6 lg:px-8 py-4 sm:py-5 gap-3 sm:gap-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 shrink-0">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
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

              <div className="relative" ref={downloadRef}>
                <button
                  type="button"
                  onClick={() => setDownloadMenu((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.exportChat}</span>
                </button>
                {downloadMenu && (
                  <div className="absolute right-0 mt-1.5 w-44 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141821] shadow-xl p-1.5 space-y-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleDownloadZip()}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FileArchive className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Loyiha (.zip)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDownloadMenu(false);
                        downloadTextFile("aerox-app.html", code, "text/html");
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>HTML (.html)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMd}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-amber-500" />
                      <span>Markdown (.md)</span>
                    </button>
                  </div>
                )}
              </div>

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

        {allErrors.length > 0 && (
          <div className="rounded-xl border border-amber-300/60 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/35 px-3.5 py-2 space-y-1 text-xs text-amber-900 dark:text-amber-200">
            {allErrors.map((err, i) => (
              <div key={`${err.message}-${i}`} className="flex items-start gap-2 font-mono">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  {err.line ? `[Qator ${err.line}] ` : ""}
                  {err.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div
        className={`flex-1 min-h-0 grid gap-3 sm:gap-4 ${
          viewMode === "split" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {(viewMode === "code" || viewMode === "split") && (
          <div className="flex flex-col min-h-[260px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-800 bg-slate-900 text-xs text-slate-400">
              <div className="flex items-center gap-1">
                {(["all", "html", "css", "js"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setEditorTab(tab)}
                    className={`px-2 py-1 rounded-md font-mono text-[11px] cursor-pointer transition-colors ${
                      editorTab === tab
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab === "all" ? "index.html" : tab.toUpperCase()}
                  </button>
                ))}
              </div>
              {isGenerating && (
                <span className="inline-flex items-center gap-1.5 text-[#60A5FA]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{t.thinking}...</span>
                </span>
              )}
            </div>
            <textarea
              value={activeEditorValue}
              onChange={(e) => {
                if (editorTab === "all") onCodeChange(e.target.value);
              }}
              readOnly={editorTab !== "all"}
              spellCheck={false}
              placeholder="<!doctype html>..."
              className="flex-1 w-full resize-none bg-slate-950 p-3.5 sm:p-4 font-mono text-[12.5px] sm:text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
            {editorTab !== "all" && (
              <div className="px-3.5 py-1.5 bg-slate-900/90 border-t border-slate-800 text-[10.5px] text-slate-400">
                Ajratilgan ko'rinish — tahrirlash uchun «index.html» yorlig'iga o'ting.
              </div>
            )}
          </div>
        )}

        {(viewMode === "preview" || viewMode === "split") && (
          <div className="flex flex-col min-h-[260px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#12151C] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.previewTab}</span>
              <span className="font-mono tabular-nums">{viewport}</span>
            </div>
            <div className="flex-1 overflow-auto flex justify-center p-2 sm:p-3">
              {code ? (
                <iframe
                  title="AeroX Live Preview"
                  sandbox="allow-scripts"
                  srcDoc={srcDocWithCatcher}
                  className={`w-full h-full min-h-[320px] rounded-xl bg-white border border-slate-200 dark:border-slate-800 transition-all ${previewWidthClass}`}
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
