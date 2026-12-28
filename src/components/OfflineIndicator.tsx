import { useEffect, useState } from "react";
import { BookOpen, FileText, Plus, Trash2, WifiOff, X } from "lucide-react";
import type { AppLanguage } from "../types";
import {
  OFFLINE_TEMPLATES,
  loadOfflineNotes,
  saveOfflineNotes,
  type OfflineNote,
} from "../lib/offlineEngine";

export function OfflineIndicator({
  language,
  onUseTemplate,
}: {
  language: AppLanguage;
  onUseTemplate?: (prompt: string) => void;
}) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<"notes" | "templates">("notes");
  const [notes, setNotes] = useState<OfflineNote[]>(() => loadOfflineNotes());
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const addNote = () => {
    if (!newTitle.trim() && !newContent.trim()) return;
    const next: OfflineNote[] = [
      {
        id: `n-${Date.now()}`,
        title: newTitle.trim() || "Qayd",
        content: newContent.trim(),
        updatedAt: Date.now(),
      },
      ...notes,
    ];
    setNotes(next);
    saveOfflineNotes(next);
    setNewTitle("");
    setNewContent("");
  };

  const deleteNote = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    saveOfflineNotes(next);
  };

  return (
    <>
      {!isOnline && (
        <div className="fixed bottom-16 md:bottom-4 left-3 right-3 sm:left-4 sm:right-auto z-40 pointer-events-none flex justify-center sm:justify-start">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg transition-colors cursor-pointer"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {language === "uz"
                ? "Oflayn rejim — qaydlar va shablonlar"
                : language === "ru"
                ? "Офлайн — заметки и шаблоны"
                : "Offline — notes & templates"}
            </span>
          </button>
        </div>
      )}

      {drawerOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-3 sm:p-4"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[82dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161E] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#1A202B]">
                <button
                  type="button"
                  onClick={() => setTab("notes")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === "notes"
                      ? "bg-white dark:bg-[#252D3C] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{language === "uz" ? "Oflayn qaydlar" : language === "ru" ? "Заметки" : "Notes"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("templates")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === "templates"
                      ? "bg-white dark:bg-[#252D3C] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{language === "uz" ? "Shablonlar" : language === "ru" ? "Шаблоны" : "Templates"}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {tab === "notes" ? (
                <>
                  <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1117] p-3">
                    <input
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Qayd sarlavhasi..."
                      className="w-full bg-transparent text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <textarea
                      value={newContent}
                      onChange={(e) => setNewContent(e.target.value)}
                      rows={2}
                      placeholder="Formula, kod yoki muhim eslatma..."
                      className="w-full resize-none bg-transparent text-xs text-slate-700 dark:text-slate-300 placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addNote}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Saqlash</span>
                    </button>
                  </div>
                  {notes.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">Hozircha oflayn qaydlar yo'q.</p>
                  ) : (
                    notes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B25] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                          <button
                            type="button"
                            onClick={() => deleteNote(n.id)}
                            className="text-slate-400 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{n.content}</p>
                      </div>
                    ))
                  )}
                </>
              ) : (
                OFFLINE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onUseTemplate?.(tpl.prompt[language]);
                      setDrawerOpen(false);
                    }}
                    className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B25] hover:border-[#2563EB]/60 p-3 space-y-1 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {tpl.title[language]}
                      </span>
                      <span className="text-[10px] font-mono text-[#2563EB]">{tpl.category}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {tpl.prompt[language]}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
