import { useMemo, useState } from "react";

interface ChartDatum {
  label: string;
  value: number;
}

interface ChartSpec {
  type?: "bar" | "line" | "area" | "pie";
  title?: string;
  data?: ChartDatum[];
}

const PALETTE = ["#2563EB", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#06B6D4", "#F97316"];

export function ChartBlock({ raw }: { raw: string }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const spec = useMemo<ChartSpec | null>(() => {
    try {
      const obj = JSON.parse(raw);
      if (obj && Array.isArray(obj.data) && obj.data.length > 0) {
        return {
          type: obj.type || "bar",
          title: obj.title,
          data: obj.data
            .map((d: { label?: unknown; value?: unknown }) => ({
              label: String(d?.label ?? ""),
              value: Number(d?.value ?? 0),
            }))
            .filter((d: ChartDatum) => Number.isFinite(d.value))
            .slice(0, 24),
        };
      }
      return null;
    } catch {
      return null;
    }
  }, [raw]);

  if (!spec || !spec.data || spec.data.length === 0) {
    return (
      <div className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#12161E] p-3 text-xs font-mono text-slate-500 overflow-x-auto">
        {raw}
      </div>
    );
  }

  const data = spec.data;
  const maxVal = Math.max(...data.map((d) => Math.abs(d.value)), 1);
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0) || 1;

  const W = 540;
  const H = 260;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 38;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const active = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="my-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11151C] overflow-hidden max-w-full">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80">
        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
          {spec.title || "Diagramma"}
        </p>
        {active && (
          <span className="text-xs font-mono text-[#2563EB] dark:text-[#60A5FA] shrink-0">
            {active.label}: {active.value.toLocaleString()}
          </span>
        )}
      </div>

      <div className="p-2.5 sm:p-3">
        {spec.type === "pie" ? (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <svg viewBox="0 0 220 220" className="w-44 h-44 shrink-0">
              {(() => {
                let acc = 0;
                return data.map((d, i) => {
                  const val = Math.max(0, d.value);
                  const frac = val / total;
                  const start = acc * Math.PI * 2 - Math.PI / 2;
                  acc += frac;
                  const end = acc * Math.PI * 2 - Math.PI / 2;
                  const x1 = 110 + 90 * Math.cos(start);
                  const y1 = 110 + 90 * Math.sin(start);
                  const x2 = 110 + 90 * Math.cos(end);
                  const y2 = 110 + 90 * Math.sin(end);
                  const large = frac > 0.5 ? 1 : 0;
                  const path = `M 110 110 L ${x1} ${y1} A 90 90 0 ${large} 1 ${x2} ${y2} Z`;
                  return (
                    <path
                      key={`${d.label}-${i}`}
                      d={path}
                      fill={PALETTE[i % PALETTE.length]}
                      opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.45}
                      onMouseEnter={() => setHoverIdx(i)}
                      onMouseLeave={() => setHoverIdx(null)}
                      className="transition-opacity cursor-pointer"
                    />
                  );
                });
              })()}
              <circle cx="110" cy="110" r="46" className="fill-white dark:fill-[#11151C]" />
            </svg>
            <div className="grid grid-cols-1 gap-1.5 text-xs min-w-[140px]">
              {data.map((d, i) => (
                <button
                  key={`${d.label}-${i}`}
                  type="button"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="flex items-center justify-between gap-3 text-left text-slate-700 dark:text-slate-300"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
                    <span className="truncate">{d.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {((Math.max(0, d.value) / total) * 100).toFixed(1)}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : spec.type === "line" || spec.type === "area" ? (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = padT + (1 - f) * innerH;
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                  <text x={padL - 6} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {Math.round(maxVal * f)}
                  </text>
                </g>
              );
            })}
            {(() => {
              const pts = data.map((d, i) => {
                const x = data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
                const y = padT + (1 - Math.max(0, d.value) / maxVal) * innerH;
                return { x, y, d, i };
              });
              const lineD = pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
              const areaD = `${lineD} L ${pts[pts.length - 1].x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z`;
              return (
                <>
                  {spec.type === "area" && <path d={areaD} fill="#2563EB" fillOpacity={0.14} />}
                  <path d={lineD} fill="none" stroke="#2563EB" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  {pts.map((p) => (
                    <g key={p.i} onMouseEnter={() => setHoverIdx(p.i)} onMouseLeave={() => setHoverIdx(null)} className="cursor-pointer">
                      <circle cx={p.x} cy={p.y} r={hoverIdx === p.i ? 5.5 : 3.5} fill="#2563EB" stroke="#fff" strokeWidth={1.5} />
                      <text x={p.x} y={H - 12} textAnchor="middle" className="fill-slate-400 text-[10px]">
                        {p.d.label.slice(0, 8)}
                      </text>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = padT + (1 - f) * innerH;
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                  <text x={padL - 6} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {Math.round(maxVal * f)}
                  </text>
                </g>
              );
            })}
            {data.map((d, i) => {
              const slotW = innerW / data.length;
              const barW = Math.min(48, slotW * 0.62);
              const x = padL + i * slotW + (slotW - barW) / 2;
              const h = (Math.max(0, d.value) / maxVal) * innerH;
              const y = padT + innerH - h;
              return (
                <g key={`${d.label}-${i}`} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)} className="cursor-pointer">
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(2, h)}
                    rx={6}
                    fill={PALETTE[i % PALETTE.length]}
                    opacity={hoverIdx === null || hoverIdx === i ? 1 : 0.55}
                  />
                  <text x={x + barW / 2} y={H - 12} textAnchor="middle" className="fill-slate-400 text-[10px]">
                    {d.label.slice(0, 9)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
