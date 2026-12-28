import { useEffect, useState } from "react";
import { Brain, Check, FolderKanban, Plus, Send, Trash2, X } from "lucide-react";
import type { AppLanguage } from "../types";
import type { UserMemoryData } from "../lib/personas";
import { PROJECT_COLORS, type AeroXProject } from "../lib/projects";

interface MemoryModalProps {
  open: boolean;
  language: AppLanguage;
  memory: UserMemoryData;
  projects: AeroXProject[];
  activeProjectId: string;
  onSaveMemory: (mem: UserMemoryData) => void;
  onSaveProjects: (projects: AeroXProject[]) => void;
  onClose: () => void;
  initialTab?: "memory" | "projects" | "telegram";
}

export function MemoryModal({
  open,
  language,
  memory,
  projects,
  activeProjectId,
  onSaveMemory,
  onSaveProjects,
  onClose,
  initialTab = "projects",
}: MemoryModalProps) {
  const [tab, setTab] = useState<"memory" | "projects" | "telegram">(initialTab);
  const [draft, setDraft] = useState<UserMemoryData>(memory);
  const [selectedProjId, setSelectedProjId] = useState<string>(
    activeProjectId !== "all" ? activeProjectId : projects[0]?.id || ""
  );
  const [projDraft, setProjDraft] = useState<AeroXProject | null>(null);
  const [newProjName, setNewProjName] = useState("");
  const [saved, setSaved] = useState(false);
  const [tgConfigured, setTgConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    setDraft(memory);
  }, [memory, open]);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    const target =
      projects.find((p) => p.id === selectedProjId) ||
      projects.find((p) => p.id === activeProjectId) ||
      projects[0] ||
      null;
    setProjDraft(target ? { ...target } : null);
  }, [selectedProjId, projects, activeProjectId, open]);

  useEffect(() => {
    if (!open || tab !== "telegram") return;
    fetch("/api/telegram/status")
      .then((r) => r.json())
      .then((d) => setTgConfigured(Boolean(d?.configured)))
      .catch(() => setTgConfigured(false));
  }, [open, tab]);

  if (!open) return null;

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/telegram/webhook`
      : "https://sizning-sayt.vercel.app/api/telegram/webhook";

  const flashSaved = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };

  const handleSaveGlobal = () => {
    onSaveMemory(draft);
    flashSaved();
  };

  const handleSaveProject = () => {
    if (!projDraft) return;
    const next = projects.map((p) =>
      p.id === projDraft.id ? { ...projDraft, updatedAt: Date.now() } : p
    );
    onSaveProjects(next);
    flashSaved();
  };

  const handleCreateProject = () => {
    const clean = newProjName.trim();
    if (!clean) return;
    const created: AeroXProject = {
      id: `proj-${Date.now()}`,
      name: clean.slice(0, 32),
      color: PROJECT_COLORS[projects.length % PROJECT_COLORS.length],
      description: "",
      techStack: "",
      decisions: "",
      memoryNotes: "",
      updatedAt: Date.now(),
    };
    const next = [...projects, created];
    onSaveProjects(next);
    setSelectedProjId(created.id);
    setNewProjName("");
  };

  const handleDeleteProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target || target.isBuiltIn) return;
    const next = projects.filter((p) => p.id !== id);
    onSaveProjects(next);
    setSelectedProjId(next[0]?.id || "");
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161E] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#1A202B] overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab("projects")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === "projects"
                  ? "bg-white dark:bg-[#252D3C] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>{language === "uz" ? "Loyihalar" : language === "ru" ? "Проекты" : "Projects"}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("memory")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === "memory"
                  ? "bg-white dark:bg-[#252D3C] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>{language === "uz" ? "Shaxsiy" : language === "ru" ? "Личная" : "Global"}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("telegram")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === "telegram"
                  ? "bg-white dark:bg-[#252D3C] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {tab === "projects" && (
            <div className="space-y-3">
              {/* Project switcher chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProjId(p.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      projDraft?.id === p.id
                        ? "border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#60A5FA]"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>

              {/* Add new project */}
              <div className="flex items-center gap-2">
                <input
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
                  placeholder={language === "uz" ? "Yangi loyiha nomi..." : "New project name..."}
                  className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={handleCreateProject}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{language === "uz" ? "Qo'shish" : "Add"}</span>
                </button>
              </div>

              {projDraft && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {projDraft.name} — {language === "uz" ? "Uzoq muddatli xotira" : "Project Memory"}
                    </span>
                    {!projDraft.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(projDraft.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-red-500 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>O'chirish</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-slate-500 block mb-1">
                      Texnologiyalar (masalan: C++, Python, React)
                    </label>
                    <input
                      value={projDraft.techStack}
                      onChange={(e) => setProjDraft({ ...projDraft, techStack: e.target.value })}
                      className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 block mb-1">
                      Qabul qilingan qarorlar va arxitektura
                    </label>
                    <textarea
                      value={projDraft.decisions}
                      onChange={(e) => setProjDraft({ ...projDraft, decisions: e.target.value })}
                      rows={2}
                      className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 block mb-1">
                      Loyiha konteksti va qo'shimcha xotira
                    </label>
                    <textarea
                      value={projDraft.memoryNotes}
                      onChange={(e) => setProjDraft({ ...projDraft, memoryNotes: e.target.value })}
                      rows={2}
                      className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveProject}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                  >
                    {saved && <Check className="w-4 h-4" />}
                    <span>{saved ? "Saqlandi!" : "Loyiha xotirasini saqlash"}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === "memory" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "uz"
                  ? "Bu ma'lumotlar qurilmangizda saqlanadi va AeroX barcha loyihalarda ularni eslab qoladi."
                  : language === "ru"
                  ? "Эти данные сохраняются локально и учитываются во всех проектах."
                  : "Saved locally on your device across all projects."}
              </p>
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  {language === "uz" ? "Ismingiz" : language === "ru" ? "Ваше имя" : "Your name"}
                </label>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Masalan: Farrux"
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  {language === "uz" ? "Kasbingiz / yo'nalishingiz" : language === "ru" ? "Профессия / интересы" : "Role / focus"}
                </label>
                <input
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  placeholder="Masalan: Muhandis, talaba, dasturchi..."
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  {language === "uz" ? "Doimiy ko'rsatmalar" : "Global preferences"}
                </label>
                <textarea
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  rows={3}
                  placeholder="Masalan: Aniq, qisqa, formulalarni LaTeX da yozing..."
                  className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveGlobal}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
              >
                {saved && <Check className="w-4 h-4" />}
                <span>{saved ? "Saqlandi" : "Shaxsiy xotirani saqlash"}</span>
              </button>
            </div>
          )}

          {tab === "telegram" && (
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p className="font-medium text-slate-900 dark:text-white">
                {language === "uz" ? "Telegram bot ulash (server orqali)" : "Connect a Telegram Bot"}
              </p>
              <p>
                {tgConfigured === true
                  ? language === "uz"
                    ? "Serverda Telegram bot sozlangan va tayyor."
                    : "Telegram bot is configured on the server."
                  : language === "uz"
                  ? "AeroX Telegram webhook endpointi tayyor. Ulanish uchun Vercel muhit o'zgaruvchilariga TELEGRAM_BOT_TOKEN qo'shing:"
                  : "Add TELEGRAM_BOT_TOKEN to your server environment variables (e.g. Vercel):"}
              </p>
              <ol className="space-y-1.5 list-decimal list-inside">
                <li>@BotFather orqali bot yarating va server tokenini oling.</li>
                <li>Vercel → Settings → Environment Variables bo'limiga <code className="font-mono text-[#2563EB]">TELEGRAM_BOT_TOKEN</code> qo'shing.</li>
                <li>Quyidagi webhook manzilini Telegram'ga ro'yxatdan o'tkazing:</li>
              </ol>
              <div className="rounded-lg bg-slate-100 dark:bg-[#0D1117] px-3 py-2 font-mono text-[11px] break-all select-all text-slate-800 dark:text-slate-200">
                {webhookUrl}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
