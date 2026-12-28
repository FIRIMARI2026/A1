import { useEffect, useId, useState } from "react";
import { Code2, Download } from "lucide-react";

export function MermaidBlock({ code }: { code: string }) {
  const reactId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);

  useEffect(() => {
    let active = true;
    const render = async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        const isDark = document.documentElement.classList.contains("dark");
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: isDark ? "dark" : "default",
        });
        const { svg: rendered } = await mermaid.render(`mmd-${reactId}-${Date.now()}`, code.trim());
        if (active) {
          setSvg(rendered);
          setError(null);
        }
      } catch {
        if (active) {
          setError("Diagrammani chizib bo'lmadi.");
        }
      }
    };
    void render();
    return () => {
      active = false;
    };
  }, [code, reactId]);

  const handleDownload = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aerox-diagramma.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="my-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11151C] overflow-hidden max-w-full">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800/80">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Blok-sxema / Diagramma
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showSource ? "Grafik" : "Kod"}</span>
          </button>
          {svg && (
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {showSource || error ? (
        <pre className="p-3 overflow-x-auto text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0D1117]">
          <code>{code}</code>
        </pre>
      ) : svg ? (
        <div
          className="p-3 overflow-x-auto flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="p-4 text-xs text-slate-400 text-center">Diagramma yuklanmoqda...</div>
      )}
    </div>
  );
}
