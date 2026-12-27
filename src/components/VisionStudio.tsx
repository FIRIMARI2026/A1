import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  Check,
  Copy,
  Download,
  FileSearch,
  FileText,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import type { AeroXModelId, AppLanguage, Attachment } from "../types";
import { UI_COPY } from "../i18n";
import {
  downloadTextFile,
  formatBytes,
  readFileAsAttachment,
} from "../lib/files";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface VisionStudioProps {
  language: AppLanguage;
}

type VisionMode = "general" | "ocr" | "summary" | "json" | "qa";

export function VisionStudio({ language }: VisionStudioProps) {
  const t = UI_COPY[language];
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [mode, setMode] = useState<VisionMode>("general");
  const [model, setModel] = useState<AeroXModelId>("gemini-helium");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    try {
      const next: Attachment[] = [];
      for (const f of Array.from(fileList).slice(0, 6)) {
        next.push(await readFileAsAttachment(f));
      }
      setAttachments((prev) => [...prev, ...next].slice(0, 6));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fayl yuklashda xatolik.");
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const runAnalysis = async () => {
    if ((attachments.length === 0 && !prompt.trim()) || isLoading) return;
    setError(null);
    setIsLoading(true);

    try {
      const resp = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          mode,
          model,
          language,
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            data: a.data,
            kind: a.kind,
            textContent: a.textContent,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Tahlil qilishda xatolik.");

      if (mode === "json") {
        try {
          setResult(JSON.stringify(JSON.parse(data.text), null, 2));
        } catch {
          setResult(data.text || "");
        }
      } else {
        setResult(data.text || "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const modes: VisionMode[] = ["general", "ocr", "summary", "json", "qa"];

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              {t.visionTitle}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.visionSubtitle}
            </p>
          </div>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value as AeroXModelId)}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer self-start"
          >
            <option value="gemini-helium">AeroX Standart</option>
            <option value="gemini-4-hydrogen">AeroX Kuchli</option>
          </select>
        </div>

        {/* Mode Segmented Bar */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === m
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t.visionModes[m]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Left: Upload & Controls */}
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
                isDragging
                  ? "border-[#2563EB] bg-[#2563EB]/8"
                  : "border-slate-300 dark:border-slate-700 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/60"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                accept="image/*,.pdf,.txt,.md,.csv,.json,.xml,audio/*,video/*"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  void handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <Upload className="w-7 h-7 mx-auto mb-2.5 text-[#2563EB]" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-1">
                {t.uploadDrop}
              </p>
              <p className="text-xs text-slate-500">Max 12 MB</p>
            </div>

            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] overflow-hidden"
                  >
                    {att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="w-full h-36 object-cover border-b border-slate-200 dark:border-slate-800"
                      />
                    ) : (
                      <div className="h-20 flex items-center justify-center bg-slate-100 dark:bg-[#181C25] border-b border-slate-200 dark:border-slate-800">
                        <FileText className="w-7 h-7 text-[#2563EB]" />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {att.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {formatBytes(att.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                        }
                        className="text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder={t.visionPromptPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
            />

            {error && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={isLoading || (attachments.length === 0 && !prompt.trim())}
              className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSearch className="w-4 h-4" />
              )}
              <span>{t.analyzeBtn}</span>
            </button>
          </div>

          {/* Right: Result */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] min-h-[380px] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.visionModes[mode]}
              </span>
              {result && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.copied : t.copy}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        mode === "json" ? "aerox-data.json" : "aerox-analysis.md",
                        result,
                        mode === "json" ? "application/json" : "text/markdown"
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex-1 p-5 overflow-auto">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#2563EB] mb-2" />
                  <p className="text-xs">{t.thinking}...</p>
                </div>
              ) : result ? (
                mode === "json" ? (
                  <pre className="text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto whitespace-pre-wrap">
                    {result}
                  </pre>
                ) : (
                  <MarkdownRenderer
                    content={result}
                    copyLabel={t.copy}
                    copiedLabel={t.copied}
                  />
                )
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400">
                  <FileSearch className="w-8 h-8 mb-2.5 opacity-60" />
                  <p className="text-xs max-w-xs">{t.visionSubtitle}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
