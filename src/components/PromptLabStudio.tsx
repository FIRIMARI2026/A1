import { useState } from "react";
import { Briefcase, Check, Copy, Loader2, UserCog, Wand2 } from "lucide-react";
import type { AppLanguage } from "../types";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface PromptLabStudioProps {
  language: AppLanguage;
}

const PERSONAS = [
  "Senior Software Architect & Code Reviewer",
  "Growth Marketing & Brand Strategist",
  "Financial Analyst & Pricing Advisor",
  "English & IELTS Speaking Tutor",
  "Product Manager & UX Strategist",
  "Startup Legal Structure Explainer (educational)",
];

export function PromptLabStudio({ language }: PromptLabStudioProps) {
  const [mode, setMode] = useState<"prompt" | "business" | "persona">("prompt");
  const [persona, setPersona] = useState(PERSONAS[0]);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const run = async () => {
    if (!input.trim() || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const resp = await fetch("/api/lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, input, persona, language }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Bajarishda xatolik.");
      setOutput(data.text || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            G'oya va Prompt laboratoriyasi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Oddiy fikrni kuchli professional promptga aylantiring, biznes g'oyani tahlil qiling yoki ekspert maslahatini oling.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMode("prompt")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              mode === "prompt"
                ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500"
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Prompt kuchaytirgich</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("business")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              mode === "business"
                ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Biznes tahlil</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("persona")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              mode === "persona"
                ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500"
            }`}
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>Ekspert roli</span>
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-4 space-y-3">
          {mode === "persona" && (
            <select
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-xs font-medium cursor-pointer"
            >
              {PERSONAS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={4}
            placeholder={
              mode === "prompt"
                ? "Qisqa g'oyangizni yozing — professional prompt qilib beraman..."
                : mode === "business"
                ? "Startap yoki biznes g'oyangizni tasvirlab bering..."
                : "Ekspertga savolingizni kiriting..."
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] p-3 text-sm focus:outline-none focus:border-[#2563EB]"
          />

          <button
            type="button"
            onClick={() => void run()}
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-semibold cursor-pointer"
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Bajarish</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {output && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-6">
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Natija
              </span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(output);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Nusxalandi" : "Nusxalash"}</span>
              </button>
            </div>
            <MarkdownRenderer content={output} />
          </div>
        )}
      </div>
    </div>
  );
}
