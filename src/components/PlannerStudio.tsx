import { useState } from "react";
import { CheckSquare, Download, Loader2, Square, Target } from "lucide-react";
import type { AppLanguage } from "../types";
import { downloadTextFile } from "../lib/files";
import { postJson } from "../lib/api";

interface PlannerStudioProps {
  language: AppLanguage;
}

interface PlanTask {
  id: string;
  text: string;
  priority: string;
}

interface RoadmapResult {
  title: string;
  overview: string;
  phases: Array<{
    name: string;
    duration: string;
    tasks: PlanTask[];
  }>;
}

export function PlannerStudio({ language }: PlannerStudioProps) {
  const [goal, setGoal] = useState("");
  const [timeframe, setTimeframe] = useState("30 kun");
  const [roadmap, setRoadmap] = useState<RoadmapResult | null>(null);
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async (overrideGoal?: string) => {
    const g = (overrideGoal ?? goal).trim();
    if (!g || isLoading) return;
    if (overrideGoal) setGoal(overrideGoal);
    setError(null);
    setIsLoading(true);
    setDoneIds({});
    try {
      const data = await postJson<Partial<RoadmapResult>>("/api/planner", {
        goal: g,
        timeframe,
        language,
      });
      const phases = Array.isArray(data.phases)
        ? data.phases.map((ph) => ({
            name: ph?.name || "Bosqich",
            duration: ph?.duration || "",
            tasks: Array.isArray(ph?.tasks) ? ph.tasks : [],
          }))
        : [];
      setRoadmap({
        title: data.title || g,
        overview: data.overview || "",
        phases,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  const allTasks = roadmap
    ? roadmap.phases.flatMap((ph, pIdx) =>
        ph.tasks.map((task, tIdx) => ({ ...task, uid: `${pIdx}-${tIdx}-${task.id}` }))
      )
    : [];
  const completedCount = allTasks.filter((t) => doneIds[t.uid]).length;
  const pct = allTasks.length > 0 ? Math.round((completedCount / allTasks.length) * 100) : 0;

  const exportMarkdown = () => {
    if (!roadmap) return;
    const lines = [`# ${roadmap.title}`, "", roadmap.overview, ""];
    roadmap.phases.forEach((ph, pIdx) => {
      lines.push(`## ${ph.name} (${ph.duration})`);
      ph.tasks.forEach((task, tIdx) => {
        const uid = `${pIdx}-${tIdx}-${task.id}`;
        lines.push(`- [${doneIds[uid] ? "x" : " "}] ${task.text}`);
      });
      lines.push("");
    });
    downloadTextFile("aerox-reja.md", lines.join("\n"), "text/markdown");
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Reja va vazifalar
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Maqsadingizni yozing — bosqichma-bosqich aniq yo'l xaritasi va belgilanuvchi vazifalar ro'yxatini oling.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Masalan: 30 kunda ingliz tilida erkin gapirishni boshlash..."
              className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3.5 text-sm focus:outline-none focus:border-[#2563EB]"
            />
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-xs font-medium cursor-pointer"
            >
              <option value="7 kun">7 kun</option>
              <option value="30 kun">30 kun</option>
              <option value="90 kun">90 kun</option>
              <option value="6 oy">6 oy</option>
            </select>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={isLoading || !goal.trim()}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Target className="w-4 h-4" />
              )}
              <span>Reja tuzish</span>
            </button>
          </div>

          {!roadmap && !isLoading && (
            <div className="flex flex-wrap gap-2">
              {[
                "Onlayn do'kon ochish",
                "Frontend dasturchi bo'lish",
                "Haftasiga 3 kun sportga qaytish",
              ].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void generate(s)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-[#2563EB] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {roadmap && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {roadmap.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {roadmap.overview}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>MD</span>
                </button>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-500">Bajarildi</span>
                  <span className="font-mono tabular-nums font-semibold text-[#2563EB]">
                    {completedCount} / {allTasks.length} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#2563EB] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roadmap.phases.map((phase, pIdx) => (
                <div
                  key={pIdx}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {phase.name}
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">
                      {phase.duration}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {phase.tasks.map((task, tIdx) => {
                      const uid = `${pIdx}-${tIdx}-${task.id}`;
                      const checked = Boolean(doneIds[uid]);
                      return (
                        <button
                          key={uid}
                          type="button"
                          onClick={() =>
                            setDoneIds((prev) => ({ ...prev, [uid]: !prev[uid] }))
                          }
                          className="w-full flex items-start gap-2.5 text-left py-1 cursor-pointer group"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`text-xs leading-relaxed ${
                              checked
                                ? "line-through text-slate-400"
                                : "text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {task.text}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
