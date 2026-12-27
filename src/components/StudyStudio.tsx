import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  RotateCw,
} from "lucide-react";
import type { AppLanguage } from "../types";
import { postJson } from "../lib/api";

interface StudyStudioProps {
  language: AppLanguage;
}

interface StudyResult {
  title: string;
  summary: string;
  quiz: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
  flashcards: Array<{ front: string; back: string }>;
}

export function StudyStudio({ language }: StudyStudioProps) {
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [tab, setTab] = useState<"quiz" | "cards" | "summary">("quiz");
  const [result, setResult] = useState<StudyResult | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    if (!topic.trim() || isLoading) return;
    setError(null);
    setIsLoading(true);
    setAnswers({});
    setCardIdx(0);
    setFlipped(false);
    try {
      const data = await postJson<Partial<StudyResult>>("/api/study", {
        topic,
        difficulty,
        count,
        language,
      });
      setResult({
        title: data.title || topic.slice(0, 80),
        summary: data.summary || "",
        quiz: Array.isArray(data.quiz)
          ? data.quiz.map((q) => ({
              question: q?.question || "",
              options: Array.isArray(q?.options) ? q.options : [],
              correctIndex: typeof q?.correctIndex === "number" ? q.correctIndex : 0,
              explanation: q?.explanation || "",
            }))
          : [],
        flashcards: Array.isArray(data.flashcards) ? data.flashcards : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Server xatoligi.");
    } finally {
      setIsLoading(false);
    }
  };

  const score = result
    ? result.quiz.reduce(
        (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;
  const answeredCount = Object.keys(answers).length;
  const currentCard = result?.flashcards[cardIdx];

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Ta'lim va test studiyasi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Mavzu yoki konspekt kiriting — interaktiv test, flashcardlar va qisqa dars xulosasi tayyor bo'ladi.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-4 space-y-3">
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={4}
            placeholder="Mavzu nomini yozing yoki dars matnini tashlang (masalan: Nyuton qonunlari, JavaScript Promise, IELTS Vocabulary)..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] p-3 text-sm focus:outline-none focus:border-[#2563EB]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-2.5 text-xs cursor-pointer"
              >
                <option value="easy">Oson</option>
                <option value="medium">O'rta</option>
                <option value="hard">Qiyin</option>
              </select>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-2.5 text-xs cursor-pointer"
              >
                <option value={5}>5 savol</option>
                <option value={7}>7 savol</option>
                <option value={10}>10 savol</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={isLoading || !topic.trim()}
              className="inline-flex items-center gap-2 h-9 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <GraduationCap className="w-4 h-4" />
              )}
              <span>Yaratish</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTab("quiz")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    tab === "quiz"
                      ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  Test ({result.quiz.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("cards")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    tab === "cards"
                      ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  Flashcard ({result.flashcards.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("summary")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    tab === "summary"
                      ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  Konspekt
                </button>
              </div>
              {tab === "quiz" && answeredCount > 0 && (
                <span className="text-xs font-mono tabular-nums font-semibold text-[#2563EB]">
                  Natija: {score} / {result.quiz.length}
                </span>
              )}
            </div>

            {tab === "quiz" && (
              <div className="space-y-3">
                {result.quiz.map((q, qIdx) => {
                  const chosen = answers[qIdx];
                  const isAnswered = chosen !== undefined;
                  return (
                    <div
                      key={qIdx}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5 space-y-3"
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = oIdx === q.correctIndex;
                          const isPicked = chosen === oIdx;
                          let cls =
                            "border-slate-200 dark:border-slate-700 hover:border-[#2563EB]/60 text-slate-700 dark:text-slate-200";
                          if (isAnswered) {
                            if (isCorrect) {
                              cls =
                                "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
                            } else if (isPicked) {
                              cls =
                                "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300";
                            } else {
                              cls = "border-slate-200/60 dark:border-slate-800 opacity-60";
                            }
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={isAnswered}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                              }
                              className={`text-left rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {isAnswered && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "cards" && currentCard && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="w-full min-h-[220px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/60 p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-mono text-slate-400 mb-3">
                    {flipped ? "Javob" : "Savol"} · {cardIdx + 1} /{" "}
                    {result.flashcards.length}
                  </span>
                  <p className="font-display text-xl font-medium text-slate-900 dark:text-white max-w-lg">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#2563EB] mt-5">
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Aylantirish</span>
                  </span>
                </button>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((i) =>
                        i === 0 ? result.flashcards.length - 1 : i - 1
                      );
                    }}
                    className="inline-flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((i) => (i + 1) % result.flashcards.length);
                    }}
                    className="inline-flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {tab === "summary" && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-6">
                <h2 className="font-display text-lg font-semibold mb-2">
                  {result.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {result.summary}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
