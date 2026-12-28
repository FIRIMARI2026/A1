import { useState } from "react";
import { Download, Image as ImageIcon, Loader2, Palette, RefreshCw } from "lucide-react";
import type { AppLanguage } from "../types";
import { postJson } from "../lib/api";

const STYLES = [
  { id: "modern", label: { uz: "Zamonaviy", en: "Modern", ru: "Современный" } },
  { id: "minimal", label: { uz: "Minimal", en: "Minimal", ru: "Минимализм" } },
  { id: "logo", label: { uz: "Logotip", en: "Logo", ru: "Логотип" } },
  { id: "poster", label: { uz: "Poster", en: "Poster", ru: "Постер" } },
  { id: "neon", label: { uz: "Neon", en: "Neon", ru: "Неон" } },
  { id: "illustration", label: { uz: "Illyustratsiya", en: "Illustration", ru: "Иллюстрация" } },
];

const RATIOS = [
  { id: "1:1", label: "1:1" },
  { id: "16:9", label: "16:9" },
  { id: "9:16", label: "9:16" },
  { id: "4:3", label: "4:3" },
];

const PALETTES = [
  { id: "blue", label: "Ko'k", swatch: "from-blue-600 to-cyan-400" },
  { id: "emerald", label: "Yashil", swatch: "from-emerald-600 to-teal-400" },
  { id: "sunset", label: "Quyosh", swatch: "from-orange-500 to-rose-500" },
  { id: "violet", label: "Binafsha", swatch: "from-indigo-600 to-fuchsia-500" },
  { id: "monochrome", label: "Monoxrom", swatch: "from-slate-900 to-slate-400" },
];

export function DesignStudio({ language }: { language: AppLanguage }) {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("modern");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [palette, setPalette] = useState("blue");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ svg: string; width: number; height: number } | null>(null);

  const handleGenerate = async () => {
    const clean = prompt.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await postJson<{
        svg?: string;
        width?: number;
        height?: number;
        error?: string;
      }>("/api/design", { prompt: clean, style, aspectRatio, palette, language }, 35000);
      if (!data.svg) {
        throw new Error(data.error || "Dizayn yaratib bo'lmadi.");
      }
      setResult({
        svg: data.svg,
        width: data.width || 1024,
        height: data.height || 1024,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!result) return;
    const blob = new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aerox-dizayn.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    if (!result) return;
    const svgBlob = new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = result.width;
      canvas.height = result.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, result.width, result.height);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = "aerox-dizayn.png";
        a.click();
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.onerror = () => URL.revokeObjectURL(svgUrl);
    img.src = svgUrl;
  };

  const presets =
    language === "uz"
      ? [
          "Futuristik texnologiya startapi uchun minimal logotip",
          "Toshkent tungi osmoni va zamonaviy binolar posteri",
          "Kofe do'koni uchun issiq rangli geometrik banner",
          "O'yin kanali uchun neon uslubidagi emblema",
        ]
      : language === "ru"
      ? [
          "Минималистичный логотип для технологического стартапа",
          "Постер ночного Ташкента с геометрическими линиями",
          "Баннер кофейни в тёплых тонах",
          "Неоновая эмблема для игрового канала",
        ]
      : [
          "Minimal geometric logo for a fintech startup",
          "Retro-modern mountain sunrise travel poster",
          "Warm editorial banner for an artisan coffee brand",
          "Futuristic neon badge for a gaming studio",
        ];

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161E] p-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#2563EB]/12 text-[#2563EB] flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {language === "uz"
                    ? "Rasm va Dizayn Studiyasi"
                    : language === "ru"
                    ? "Студия дизайна и графики"
                    : "Visual Design Studio"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === "uz"
                    ? "Logo, banner, poster va vektor rasmlar (PNG / SVG)"
                    : language === "ru"
                    ? "Логотипы, баннеры, постеры и векторная графика"
                    : "Logos, banners, posters, and vector art (PNG / SVG)"}
                </p>
              </div>
            </div>

            <div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                placeholder={
                  language === "uz"
                    ? "Qanday rasm, logo yoki poster yaratmoqchisiz?"
                    : language === "ru"
                    ? "Опишите желаемый дизайн, логотип или постер..."
                    : "Describe your logo, poster, banner, or illustration..."
                }
                className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3.5 py-2.5 text-[15px] sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            {/* Style */}
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                {language === "uz" ? "Uslub" : language === "ru" ? "Стиль" : "Style"}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`min-h-[36px] px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      style === s.id
                        ? "bg-[#2563EB] text-white"
                        : "bg-slate-100 dark:bg-[#191E28] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    {s.label[language]}
                  </button>
                ))}
              </div>
            </div>

            {/* Ratio */}
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                {language === "uz" ? "O'lcham" : language === "ru" ? "Формат" : "Aspect ratio"}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {RATIOS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAspectRatio(r.id)}
                    className={`min-h-[34px] rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                      aspectRatio === r.id
                        ? "bg-[#2563EB] text-white"
                        : "bg-slate-100 dark:bg-[#191E28] text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Palette */}
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                {language === "uz" ? "Ranglar" : language === "ru" ? "Палитра" : "Palette"}
              </p>
              <div className="flex flex-wrap gap-2">
                {PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPalette(p.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      palette === p.id
                        ? "border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full bg-gradient-to-tr ${p.swatch}`} />
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={loading || !prompt.trim()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {language === "uz"
                      ? "Yaratilmoqda..."
                      : language === "ru"
                      ? "Создаётся..."
                      : "Generating..."}
                  </span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" />
                  <span>
                    {language === "uz"
                      ? "Dizayn yaratish"
                      : language === "ru"
                      ? "Создать дизайн"
                      : "Generate Design"}
                  </span>
                </>
              )}
            </button>

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 px-1">
              {language === "uz" ? "Tezkor misollar" : language === "ru" ? "Примеры" : "Quick prompts"}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPrompt(p)}
                  className="text-left text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161E] hover:border-[#2563EB]/50 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Preview */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161E] p-4 min-h-[340px] flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200/80 dark:border-slate-800/80">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {language === "uz" ? "Natija" : language === "ru" ? "Результат" : "Preview"}
              </span>
              {result && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleGenerate()}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#2563EB]/60 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#2563EB]/60 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 flex items-center justify-center rounded-xl bg-slate-100/70 dark:bg-[#0B0E14] p-3 overflow-hidden min-h-[280px]">
              {loading ? (
                <div className="text-center space-y-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#2563EB] mx-auto" />
                  <p className="text-xs text-slate-500">
                    {language === "uz"
                      ? "Vektor dizayn chizilmoqda..."
                      : language === "ru"
                      ? "Создаётся векторная графика..."
                      : "Crafting vector artwork..."}
                  </p>
                </div>
              ) : result ? (
                <div
                  className="w-full max-h-[520px] flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-[480px] [&>svg]:w-auto [&>svg]:h-auto [&>svg]:rounded-xl [&>svg]:shadow-lg"
                  dangerouslySetInnerHTML={{ __html: result.svg }}
                />
              ) : (
                <div className="text-center space-y-2 px-4">
                  <ImageIcon className="w-10 h-10 text-slate-400/60 mx-auto" />
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    {language === "uz"
                      ? "Tavsif yozing va «Dizayn yaratish» tugmasini bosing"
                      : language === "ru"
                      ? "Введите описание и нажмите «Создать дизайн»"
                      : "Describe your artwork and click Generate Design"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
