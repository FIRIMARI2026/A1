import { useState, type KeyboardEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import type { AppLanguage, GroundedPlace, GroundedSource } from "../types";
import { UI_COPY } from "../i18n";
import { safeExternalUrl } from "../lib/files";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ResearchStudioProps {
  language: AppLanguage;
}

export function ResearchStudio({ language }: ResearchStudioProps) {
  const t = UI_COPY[language];
  const [mode, setMode] = useState<"web" | "maps">("web");
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [report, setReport] = useState("");
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [places, setPlaces] = useState<GroundedPlace[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setError("Brauzer joylashuvni qo'llab-quvvatlamaydi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => setError("Joylashuvga ruxsat berilmadi.")
    );
  };

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q || isLoading) return;
    if (overrideQuery) setQuery(overrideQuery);
    setError(null);
    setIsLoading(true);
    setReport("");
    setSources([]);
    setPlaces([]);

    try {
      const resp = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          mode,
          coords: mode === "maps" ? coords : null,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Qidiruvda xatolik.");
      setReport(data.text || "");
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setPlaces(Array.isArray(data.places) ? data.places : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void runSearch();
    }
  };

  const suggestions =
    mode === "web"
      ? [
          "2026-yilda eng mashhur sun'iy intellekt texnologiyalari",
          "O'zbekiston IT sohasi va startaplar bozori tahlili",
          "Yangi elektromobillar solishtiruvi va batareya texnologiyasi",
        ]
      : [
          "Toshkentdagi eng yaxshi sokin kofe va kovorking joylari",
          "Yaqin atrofdagi sifatli milliy oshxonalar",
          "Samarqanddagi tarixiy maskanlar va tavsiyalar",
        ];

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            {t.researchTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.researchSubtitle}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMode("web")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                mode === "web"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.webResearchTab}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("maps")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                mode === "maps"
                  ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{t.mapsResearchTab}</span>
            </button>
          </div>

          {mode === "maps" && (
            <button
              type="button"
              onClick={requestLocation}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                coords
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] text-slate-700 dark:text-slate-300 hover:border-[#2563EB]"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{coords ? t.locationActive : t.useLocation}</span>
            </button>
          )}
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-2 focus-within:border-[#2563EB] transition-colors">
          <Search className="w-4 h-4 ml-2 text-slate-400 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.researchPlaceholder}
            className="flex-1 min-w-0 bg-transparent px-1 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void runSearch()}
            disabled={isLoading || !query.trim()}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{t.researchBtn}</span>
          </button>
        </div>

        {/* Suggestions */}
        {!report && !isLoading && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void runSearch(s)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/60 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 transition-colors cursor-pointer text-left"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-12 flex flex-col items-center justify-center text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563EB] mb-2" />
            <p className="text-xs">{t.thinking}...</p>
          </div>
        )}

        {/* Verified Sources / Places */}
        {sources.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t.sources} ({sources.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {sources.map((src, i) => {
                const safe = safeExternalUrl(src.url);
                if (!safe) return null;
                let host = safe;
                try {
                  host = new URL(safe).hostname.replace(/^www\./, "");
                } catch {
                  // ignore
                }
                return (
                  <a
                    key={`${safe}-${i}`}
                    href={safe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/60 px-3 py-2.5 text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {src.title || host}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{host}</p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {places.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t.places} ({places.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {places.map((p, i) => {
                const safe = safeExternalUrl(p.url);
                if (!safe) return null;
                return (
                  <a
                    key={`${safe}-${i}`}
                    href={safe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/60 p-3.5 transition-colors flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                        <MapPin className="w-4 h-4 text-[#2563EB] shrink-0" />
                        <span className="truncate">{p.name || "Google Maps"}</span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                    {p.snippets && p.snippets[0] && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {p.snippets[0]}
                      </p>
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Report Body */}
        {report && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {mode === "maps" ? t.mapsResearchTab : t.webResearchTab}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(report);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t.copied : t.copy}</span>
              </button>
            </div>
            <MarkdownRenderer
              content={report}
              copyLabel={t.copy}
              copiedLabel={t.copied}
            />
          </div>
        )}
      </div>
    </div>
  );
}
