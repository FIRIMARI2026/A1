import { useMemo, useState, type MouseEvent } from "react";
import { compile, type EvalFunction } from "mathjs";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

interface PlotSpec {
  title?: string;
  expressions?: string[];
  xMin?: number;
  xMax?: number;
}

const COLORS = ["#2563EB", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6"];

export function MathPlotBlock({ raw }: { raw: string }) {
  const parsed = useMemo<PlotSpec | null>(() => {
    try {
      const obj = JSON.parse(raw);
      if (obj && Array.isArray(obj.expressions) && obj.expressions.length > 0) {
        return obj as PlotSpec;
      }
      return null;
    } catch {
      return null;
    }
  }, [raw]);

  const baseMin = typeof parsed?.xMin === "number" && Number.isFinite(parsed.xMin) ? parsed.xMin : -6;
  const baseMax = typeof parsed?.xMax === "number" && Number.isFinite(parsed.xMax) && parsed.xMax > baseMin ? parsed.xMax : baseMin + 12;

  const [zoom, setZoom] = useState(1);
  const [hoverX, setHoverX] = useState<number | null>(null);

  const center = (baseMin + baseMax) / 2;
  const halfSpan = ((baseMax - baseMin) / 2) / zoom;
  const xMin = center - halfSpan;
  const xMax = center + halfSpan;

  const W = 560;
  const H = 300;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const compiled = useMemo(() => {
    if (!parsed?.expressions) return [];
    const items: Array<{ expr: string; fn: EvalFunction }> = [];
    for (const expr of parsed.expressions.slice(0, 5)) {
      const clean = String(expr)
        .replace(/^y\s*=\s*/i, "")
        .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, "")
        .replace(/×/g, "*")
        .replace(/−/g, "-")
        .replace(/π/g, "pi");
      try {
        items.push({ expr: String(expr), fn: compile(clean) });
      } catch {
        // skip invalid expression
      }
    }
    return items;
  }, [parsed]);

  const plotData = useMemo(() => {
    const samples = 220;
    const allY: number[] = [];
    const series = compiled.map(({ expr, fn }, idx) => {
      const pts: Array<{ x: number; y: number | null }> = [];
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        try {
          const val = Number(fn.evaluate({ x }));
          if (Number.isFinite(val) && Math.abs(val) < 1e5) {
            pts.push({ x, y: val });
            allY.push(val);
          } else {
            pts.push({ x, y: null });
          }
        } catch {
          pts.push({ x, y: null });
        }
      }
      return { expr, fn, color: COLORS[idx % COLORS.length], pts };
    });

    if (allY.length === 0) {
      return { series, yMin: -5, yMax: 5 };
    }
    const sorted = [...allY].sort((a, b) => a - b);
    const pLow = sorted[Math.floor(sorted.length * 0.02)] ?? sorted[0];
    const pHigh = sorted[Math.ceil(sorted.length * 0.98) - 1] ?? sorted[sorted.length - 1];
    let yMin = Math.min(pLow, 0);
    let yMax = Math.max(pHigh, 0);
    if (Math.abs(yMax - yMin) < 1e-6) {
      yMin -= 2;
      yMax += 2;
    } else {
      const margin = (yMax - yMin) * 0.12;
      yMin -= margin;
      yMax += margin;
    }
    return { series, yMin, yMax };
  }, [compiled, xMin, xMax]);

  if (!parsed || compiled.length === 0) {
    return (
      <div className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#12161E] p-3 text-xs font-mono text-slate-500 overflow-x-auto">
        {raw}
      </div>
    );
  }

  const toX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * innerW;
  const toY = (y: number) => padT + (1 - (y - plotData.yMin) / (plotData.yMax - plotData.yMin)) * innerH;

  const axisY = plotData.yMin <= 0 && plotData.yMax >= 0 ? toY(0) : null;
  const axisX = xMin <= 0 && xMax >= 0 ? toX(0) : null;

  const handleMouseMove = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    if (relX < padL || relX > W - padR) {
      setHoverX(null);
      return;
    }
    const x = xMin + ((relX - padL) / innerW) * (xMax - xMin);
    setHoverX(x);
  };

  const fmt = (n: number) => (Math.abs(n) >= 100 ? n.toFixed(0) : Math.abs(n) >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.00$/, "");

  const xTicks = Array.from({ length: 5 }, (_, i) => xMin + (i / 4) * (xMax - xMin));
  const yTicks = Array.from({ length: 5 }, (_, i) => plotData.yMin + (i / 4) * (plotData.yMax - plotData.yMin));

  return (
    <div className="my-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11151C] overflow-hidden max-w-full">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {parsed.title || "Interaktiv grafik"}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
            {plotData.series.map((s) => (
              <span key={s.expr} className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-0.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.expr}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(8, z * 1.5))}
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            title="Yaqinlashtirish"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.25, z / 1.5))}
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            title="Uzoqlashtirish"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            title="Qaytarish"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block select-none touch-manipulation"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverX(null)}
        >
          {/* Grid */}
          {xTicks.map((t, i) => (
            <g key={`x-${i}`}>
              <line x1={toX(t)} y1={padT} x2={toX(t)} y2={H - padB} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
              <text x={toX(t)} y={H - 10} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                {fmt(t)}
              </text>
            </g>
          ))}
          {yTicks.map((t, i) => (
            <g key={`y-${i}`}>
              <line x1={padL} y1={toY(t)} x2={W - padR} y2={toY(t)} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
              <text x={padL - 7} y={toY(t) + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                {fmt(t)}
              </text>
            </g>
          ))}

          {/* Principal Axes */}
          {axisY !== null && (
            <line x1={padL} y1={axisY} x2={W - padR} y2={axisY} stroke="currentColor" className="text-slate-400 dark:text-slate-600" strokeWidth={1.3} />
          )}
          {axisX !== null && (
            <line x1={axisX} y1={padT} x2={axisX} y2={H - padB} stroke="currentColor" className="text-slate-400 dark:text-slate-600" strokeWidth={1.3} />
          )}

          {/* Curves */}
          {plotData.series.map((s) => {
            let d = "";
            let penDown = false;
            for (const pt of s.pts) {
              if (pt.y === null) {
                penDown = false;
                continue;
              }
              const px = toX(pt.x);
              const py = Math.max(padT - 12, Math.min(H - padB + 12, toY(pt.y)));
              d += penDown ? ` L ${px.toFixed(1)} ${py.toFixed(1)}` : ` M ${px.toFixed(1)} ${py.toFixed(1)}`;
              penDown = true;
            }
            return <path key={s.expr} d={d} fill="none" stroke={s.color} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />;
          })}

          {/* Hover crosshair */}
          {hoverX !== null && (
            <g>
              <line x1={toX(hoverX)} y1={padT} x2={toX(hoverX)} y2={H - padB} stroke="#2563EB" strokeOpacity={0.45} strokeDasharray="4 3" />
              {plotData.series.map((s) => {
                try {
                  const yVal = Number(s.fn.evaluate({ x: hoverX }));
                  if (!Number.isFinite(yVal) || yVal < plotData.yMin || yVal > plotData.yMax) return null;
                  return <circle key={s.expr} cx={toX(hoverX)} cy={toY(yVal)} r={4} fill={s.color} stroke="#fff" strokeWidth={1.5} />;
                } catch {
                  return null;
                }
              })}
            </g>
          )}
        </svg>

        {hoverX !== null && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1">
            <span>x = {fmt(hoverX)}</span>
            {plotData.series.map((s) => {
              try {
                const y = Number(s.fn.evaluate({ x: hoverX }));
                if (!Number.isFinite(y)) return null;
                return (
                  <span key={s.expr} style={{ color: s.color }}>
                    y = {fmt(y)}
                  </span>
                );
              } catch {
                return null;
              }
            })}
          </div>
        )}
      </div>
    </div>
  );
}
