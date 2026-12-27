import { useRef, useState, type ChangeEvent } from "react";
import {
  BarChart3,
  Check,
  Copy,
  LineChart,
  Loader2,
  Upload,
} from "lucide-react";
import type { AppLanguage } from "../types";
import { postJson } from "../lib/api";

interface DataStudioProps {
  language: AppLanguage;
}

interface DataAnalysisResult {
  title: string;
  summary: string;
  kpis: Array<{ label: string; value: string; note: string }>;
  chartTitle: string;
  chartData: Array<{ label: string; value: number }>;
  insights: string[];
}

const SAMPLE_CSV = `Oy,Sotuvlar,Xarajatlar,Mijozlar
Yanvar,4200,2800,112
Fevral,5100,3050,138
Mart,6400,3400,174
Aprel,5900,3200,160
May,7800,3850,215
Iyun,9200,4100,264`;

export function DataStudio({ language }: DataStudioProps) {
  const [dataset, setDataset] = useState("");
  const [question, setQuestion] = useState("");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [result, setResult] = useState<DataAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setDataset(text.slice(0, 60000));
    } catch {
      setError("Faylni o'qishda xatolik.");
    }
    e.target.value = "";
  };

  const analyze = async (overrideData?: string) => {
    const payload = (overrideData ?? dataset).trim();
    if (!payload || isLoading) return;
    if (overrideData) setDataset(overrideData);
    setError(null);
    setIsLoading(true);
    try {
      const data = await postJson<Partial<DataAnalysisResult>>(
        "/api/data-analyze",
        { dataset: payload, question, language }
      );
      setResult({
        title: data.title || "Tahlil natijasi",
        summary: data.summary || "",
        kpis: Array.isArray(data.kpis) ? data.kpis : [],
        chartTitle: data.chartTitle || "Diagramma",
        chartData: Array.isArray(data.chartData) ? data.chartData : [],
        insights: Array.isArray(data.insights) ? data.insights : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  const chartPoints = result?.chartData || [];
  const maxVal = Math.max(1, ...chartPoints.map((p) => Number(p.value) || 0));

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Ma'lumotlar va grafiklar
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              CSV, jadval yoki raqamlarni kiriting — KPI, diagramma va asosiy xulosalar tayyor bo'ladi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,.json"
              className="hidden"
              onChange={handleFile}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#2563EB] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>CSV yuklash</span>
            </button>
            <button
              type="button"
              onClick={() => void analyze(SAMPLE_CSV)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#2563EB] cursor-pointer"
            >
              Namuna
            </button>
          </div>
        </div>

        {/* Input panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-4 space-y-3">
          <textarea
            value={dataset}
            onChange={(e) => setDataset(e.target.value)}
            rows={5}
            placeholder="CSV yoki jadval ma'lumotlarini shu yerga tashlang..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] p-3 font-mono text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Nimaga e'tibor qaratish kerak? (ixtiyoriy)"
              className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-sm focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              onClick={() => void analyze()}
              disabled={isLoading || !dataset.trim()}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BarChart3 className="w-4 h-4" />
              )}
              <span>Tahlil qilish</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Output Dashboard */}
        {result && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {result.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  {result.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>JSON</span>
              </button>
            </div>

            {/* KPI Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {result.kpis.slice(0, 4).map((kpi, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-4"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {kpi.label}
                  </p>
                  <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">{kpi.note}</p>
                </div>
              ))}
            </div>

            {/* Chart + Insights */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {result.chartTitle}
                  </h3>
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#181C25]">
                    <button
                      type="button"
                      onClick={() => setChartType("bar")}
                      className={`p-1.5 rounded-md cursor-pointer ${
                        chartType === "bar"
                          ? "bg-white dark:bg-[#252C3A] text-[#2563EB]"
                          : "text-slate-500"
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartType("line")}
                      className={`p-1.5 rounded-md cursor-pointer ${
                        chartType === "line"
                          ? "bg-white dark:bg-[#252C3A] text-[#2563EB]"
                          : "text-slate-500"
                      }`}
                    >
                      <LineChart className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {chartPoints.length > 0 && (
                  <div className="flex-1 min-h-[220px] flex items-end">
                    {chartType === "bar" ? (
                      <div className="w-full h-56 flex items-end gap-2 sm:gap-3 pt-4">
                        {chartPoints.map((pt, i) => {
                          const pct = Math.max(4, (Math.max(0, pt.value) / maxVal) * 100);
                          return (
                            <div
                              key={i}
                              className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5"
                            >
                              <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 truncate max-w-full">
                                {pt.value}
                              </span>
                              <div className="w-full flex-1 flex items-end">
                                <div
                                  className="w-full rounded-t-lg bg-[#2563EB] transition-all"
                                  style={{ height: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-slate-500 truncate max-w-full">
                                {pt.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <svg
                        viewBox="0 0 600 220"
                        className="w-full h-56 overflow-visible"
                      >
                        <polyline
                          fill="none"
                          stroke="#2563EB"
                          strokeWidth="3"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={chartPoints
                            .map((pt, idx) => {
                              const x =
                                chartPoints.length === 1
                                  ? 300
                                  : (idx / (chartPoints.length - 1)) * 540 + 30;
                              const y =
                                185 - (Math.max(0, pt.value) / maxVal) * 150;
                              return `${x},${y}`;
                            })
                            .join(" ")}
                        />
                        {chartPoints.map((pt, idx) => {
                          const x =
                            chartPoints.length === 1
                              ? 300
                              : (idx / (chartPoints.length - 1)) * 540 + 30;
                          const y = 185 - (Math.max(0, pt.value) / maxVal) * 150;
                          return (
                            <g key={idx}>
                              <circle cx={x} cy={y} r="5" fill="#2563EB" />
                              <text
                                x={x}
                                y={y - 11}
                                textAnchor="middle"
                                className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono"
                              >
                                {pt.value}
                              </text>
                              <text
                                x={x}
                                y={208}
                                textAnchor="middle"
                                className="fill-slate-500 text-[11px]"
                              >
                                {pt.label.slice(0, 8)}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Asosiy xulosalar
                </h3>
                <ul className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {result.insights.map((ins, i) => (
                    <li key={i} className="pb-2.5 border-b border-slate-100 dark:border-slate-800/70 last:border-0 last:pb-0">
                      <span className="font-mono text-[#2563EB] mr-1.5 tabular-nums">
                        0{i + 1}.
                      </span>
                      {ins}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
