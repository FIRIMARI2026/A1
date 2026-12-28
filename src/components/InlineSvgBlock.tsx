import { useMemo, useState } from "react";
import { Code2, Download, Play, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { wrapSvgAsHtml } from "../lib/files";

function sanitizeSvg(raw: string): string | null {
  const trimmed = raw.trim();
  const start = trimmed.indexOf("<svg");
  const end = trimmed.lastIndexOf("</svg>");
  if (start === -1 || end === -1 || end <= start) return null;
  let svg = trimmed.slice(start, end + 6);
  // Strip executable or unsafe SVG constructs
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "");
  return svg;
}

export function InlineSvgBlock({
  code,
  onPreviewHtml,
}: {
  code: string;
  onPreviewHtml?: (html: string) => void;
}) {
  const [showSource, setShowSource] = useState(false);
  const [zoom, setZoom] = useState(1);

  const safeSvg = useMemo(() => sanitizeSvg(code), [code]);

  if (!safeSvg) {
    return (
      <pre className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-3 text-xs font-mono text-slate-200 overflow-x-auto">
        <code>{code}</code>
      </pre>
    );
  }

  const handleDownload = () => {
    const blob = new Blob([safeSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aerox-sxema.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="my-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#0F172A] overflow-hidden max-w-full">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 text-xs text-slate-300">
        <span className="font-medium truncate">Interaktiv SVG sxema</span>
        <div className="flex items-center gap-1 shrink-0">
          {!showSource && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
                title="Yaqinlashtirish"
                className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.25).toFixed(2))))}
                title="Uzoqlashtirish"
                className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title="Qaytarish"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            title="Kod"
            className={`px-2 h-7 inline-flex items-center gap-1 rounded-md text-[11px] font-medium cursor-pointer ${
              showSource ? "bg-[#2563EB] text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>
          {onPreviewHtml && (
            <button
              type="button"
              onClick={() => onPreviewHtml(wrapSvgAsHtml(safeSvg))}
              title="Kod studiyasida ochish"
              className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
            >
              <Play className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            title="SVG yuklash"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showSource ? (
        <pre className="p-3.5 text-xs font-mono text-slate-200 overflow-x-auto max-h-[340px]">
          <code>{safeSvg}</code>
        </pre>
      ) : (
        <div className="p-3 sm:p-4 overflow-auto flex items-center justify-center min-h-[160px]">
          <div
            className="transition-transform origin-center flex items-center justify-center w-full [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:max-h-[420px]"
            style={{ transform: `scale(${zoom})` }}
            dangerouslySetInnerHTML={{ __html: safeSvg }}
          />
        </div>
      )}
    </div>
  );
}
