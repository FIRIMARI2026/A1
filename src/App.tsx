import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import {
  AudioWaveform,
  BarChart3,
  Code2,
  Download,
  FileSearch,
  Globe,
  GraduationCap,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PenLine,
  Plus,
  Search,
  Sun,
  Target,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import {
  type AeroXModelId,
  type AppLanguage,
  type ChatMessage,
  type Conversation,
  type StudioView,
} from "./types";
import { UI_COPY } from "./i18n";
import { downloadTextFile } from "./lib/files";
import {
  auth,
  deleteConversationFromCloud,
  ensureUserProfile,
  googleProvider,
  loadConversationsFromCloud,
  loadMessagesFromCloud,
  saveMessageToCloud,
  updatePrefsInCloud,
  upsertConversationInCloud,
} from "./lib/firebase";
import { OWNER_EMAIL } from "./lib/plans";
import { AeroXLogo } from "./components/AeroXLogo";
import { AuthGate } from "./components/AuthGate";
import { ChatWorkspace } from "./components/ChatWorkspace";
import { CodeStudio } from "./components/CodeStudio";
import { VisionStudio } from "./components/VisionStudio";
import { VoiceStudio } from "./components/VoiceStudio";
import { WriterStudio } from "./components/WriterStudio";
import { ResearchStudio } from "./components/ResearchStudio";
import { DataStudio } from "./components/DataStudio";
import { PlannerStudio } from "./components/PlannerStudio";
import { StudyStudio } from "./components/StudyStudio";
import { PromptLabStudio } from "./components/PromptLabStudio";

const THEME_KEY = "aerox_theme_v1";
const LANG_KEY = "aerox_lang_v1";

function createEmptyConversation(): Conversation {
  return {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "Yangi suhbat",
    messages: [],
    updatedAt: Date.now(),
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light") return false;
      if (saved === "dark") return true;
    } catch {
      // ignore
    }
    return true;
  });

  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "uz" || saved === "en" || saved === "ru") return saved;
    } catch {
      // ignore
    }
    return "uz";
  });

  const [profileLoaded, setProfileLoaded] = useState(false);

  const [view, setView] = useState<StudioView>("chat");
  const [model, setModel] = useState<AeroXModelId>("gemini-3.5-flash-lite");
  const [conversations, setConversations] = useState<Conversation[]>(() => [
    createEmptyConversation(),
  ]);
  const [activeId, setActiveId] = useState<string>("");
  const [loadedMsgIds, setLoadedMsgIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [studioCode, setStudioCode] = useState("");
  const cloudConvIdsRef = useRef<Set<string>>(new Set());

  const t = UI_COPY[language];
  const isOwner = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL
  );
  const displayFirstName =
    user?.displayName?.trim() || user?.email?.split("@")[0] || "";

  // Apply theme
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // ignore
    }
  }, [isDark]);

  // Persist language locally
  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfileLoaded(false);
        const fresh = createEmptyConversation();
        setConversations([fresh]);
        setActiveId(fresh.id);
        setLoadedMsgIds({});
        return;
      }

      try {
        const profile = await ensureUserProfile({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName,
          email: firebaseUser.email,
          photoURL: firebaseUser.photoURL,
          language,
          theme: isDark ? "dark" : "light",
        });

        setLanguage(profile.language);
        setIsDark(profile.theme === "dark");
        setProfileLoaded(true);

        const cloudConvs = await loadConversationsFromCloud(firebaseUser.uid);
        cloudConvIdsRef.current = new Set(cloudConvs.map((c) => c.id));
        const fresh = createEmptyConversation();
        if (cloudConvs.length > 0) {
          setConversations([fresh, ...cloudConvs]);
          setActiveId(cloudConvs[0].id);
        } else {
          setConversations([fresh]);
          setActiveId(fresh.id);
        }
      } catch (err) {
        console.error("Profile init failed:", err);
        setProfileLoaded(true);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lazy load messages when selecting a cloud conversation
  useEffect(() => {
    if (!user || !activeId || loadedMsgIds[activeId]) return;
    const conv = conversations.find((c) => c.id === activeId);
    if (!conv || conv.messages.length > 0 || !cloudConvIdsRef.current.has(activeId)) {
      setLoadedMsgIds((prev) => ({ ...prev, [activeId]: true }));
      return;
    }

    let cancelled = false;
    loadMessagesFromCloud(user.uid, activeId)
      .then((msgs) => {
        if (cancelled) return;
        setLoadedMsgIds((prev) => ({ ...prev, [activeId]: true }));
        if (msgs.length > 0) {
          setConversations((prev) =>
            prev.map((c) => (c.id === activeId ? { ...c, messages: msgs } : c))
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedMsgIds((prev) => ({ ...prev, [activeId]: true }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, activeId, loadedMsgIds, conversations]);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeId) || conversations[0]
    );
  }, [conversations, activeId]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations
      .filter((c) => c.messages.length > 0 || c.id === activeId)
      .filter((c) => !q || c.title.toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [conversations, searchQuery, activeId]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Google bilan kirishda xatolik yuz berdi."
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleLanguageChange = (next: AppLanguage) => {
    setLanguage(next);
    if (user && profileLoaded) {
      void updatePrefsInCloud(user.uid, { language: next }).catch(() => {});
    }
  };

  const handleThemeToggle = () => {
    const next = !isDark;
    setIsDark(next);
    if (user && profileLoaded) {
      void updatePrefsInCloud(user.uid, { theme: next ? "dark" : "light" }).catch(
        () => {}
      );
    }
  };

  const handleBeforeSend = useCallback((): boolean => true, []);

  const handlePersistTurn = useCallback(
    (userMsg: ChatMessage, assistantMsg: ChatMessage) => {
      if (!user || !activeConversation) return;
      const convId = activeConversation.id;
      const title =
        userMsg.text.trim().slice(0, 44) || activeConversation.title || "Suhbat";
      const nextCount = activeConversation.messages.length + 2;

      void (async () => {
        try {
          await upsertConversationInCloud(user.uid, convId, title, nextCount);
          cloudConvIdsRef.current.add(convId);
          await saveMessageToCloud(user.uid, convId, userMsg);
          await saveMessageToCloud(user.uid, convId, assistantMsg);
        } catch (err) {
          console.error("Cloud sync turn failed:", err);
        }
      })();
    },
    [user, activeConversation]
  );

  const handleNewChat = () => {
    const existingEmpty = conversations.find((c) => c.messages.length === 0);
    if (existingEmpty) {
      setActiveId(existingEmpty.id);
    } else {
      const next = createEmptyConversation();
      setConversations((prev) => [next, ...prev]);
      setActiveId(next.id);
    }
    setView("chat");
    setSidebarOpen(false);
  };

  const handleUpdateMessages = (
    updater: (prev: ChatMessage[]) => ChatMessage[]
  ) => {
    if (!activeConversation) return;
    const targetId = activeConversation.id;
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== targetId) return conv;
        const nextMessages = updater(conv.messages);
        const firstUser = nextMessages.find(
          (m) => m.role === "user" && m.text.trim()
        );
        const nextTitle = firstUser
          ? firstUser.text.trim().slice(0, 44)
          : conv.title;
        return {
          ...conv,
          title: nextTitle,
          messages: nextMessages,
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleDeleteChat = (id: string) => {
    if (user) {
      void deleteConversationFromCloud(user.uid, id).catch(() => {});
    }
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyConversation();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleExportChat = () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const md = activeConversation.messages
      .map((m) => `### ${m.role === "user" ? "Siz" : "AeroX"}\n\n${m.text}`)
      .join("\n\n---\n\n");
    downloadTextFile("aerox-suhbat.md", md, "text/markdown");
  };

  const handlePreviewHtml = (html: string) => {
    setStudioCode(html);
    setView("code");
  };

  const navItems: Array<{ id: StudioView; icon: typeof MessageSquare }> = [
    { id: "chat", icon: MessageSquare },
    { id: "writer", icon: PenLine },
    { id: "planner", icon: Target },
    { id: "code", icon: Code2 },
    { id: "vision", icon: FileSearch },
    { id: "voice", icon: AudioWaveform },
    { id: "data", icon: BarChart3 },
    { id: "study", icon: GraduationCap },
    { id: "research", icon: Globe },
    { id: "lab", icon: Wand2 },
  ];

  if (!authReady) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#F7F8FA] dark:bg-[#0B0D11] gap-3">
        <AeroXLogo size={40} />
        <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        language={language}
        isDark={isDark}
        onLanguageChange={handleLanguageChange}
        onSignIn={handleSignIn}
        error={authError}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F7F8FA] text-[#0F172A] dark:bg-[#0B0D11] dark:text-[#F1F5F9]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[268px] shrink-0 flex flex-col border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#101319] transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Row */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => setView("chat")}
            className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <AeroXLogo size={26} />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              AeroX
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="p-3 shrink-0">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.newChat}</span>
          </button>
        </div>

        {/* Studio Navigation */}
        <nav className="px-2.5 space-y-0.5 shrink-0 max-h-[42dvh] overflow-y-auto">
          {navItems.map(({ id, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setView(id);
                  setSidebarOpen(false);
                }}
                className={`w-full min-h-[38px] flex items-center gap-2.5 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#2563EB]/10 text-[#2563EB] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA]"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.nav[id]}</span>
              </button>
            );
          })}
        </nav>

        {/* Chat History */}
        <div className="flex-1 min-h-0 flex flex-col mt-3 border-t border-slate-200/80 dark:border-slate-800/80 pt-3">
          <div className="px-3 mb-2">
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-[#181C25] px-2.5 h-8">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchChats}
                className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 space-y-0.5 pb-2">
            {filteredConversations.length === 0 ? (
              <p className="text-xs text-slate-400 px-3 py-4 text-center">
                {t.noChats}
              </p>
            ) : (
              filteredConversations.map((conv) => {
                const isActive =
                  view === "chat" && conv.id === activeConversation?.id;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      isActive
                        ? "bg-slate-200/70 dark:bg-[#1B202B] text-slate-900 dark:text-white font-medium"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(conv.id);
                        setView("chat");
                        setSidebarOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left truncate cursor-pointer"
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteChat(conv.id)}
                      title={t.deleteChat}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/15 hover:text-red-500 transition-opacity cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* User Profile + Language + Theme */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#2563EB]/15 text-[#2563EB] flex items-center justify-center text-xs font-bold shrink-0">
                  {(user.displayName || user.email || "U")[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                  {user.displayName || user.email}
                </p>
                {isOwner && (
                  <p className="text-[10px] font-semibold text-[#2563EB] dark:text-[#60A5FA] leading-tight">
                    {language === "uz"
                      ? "AeroX Egasi"
                      : language === "ru"
                      ? "Владелец AeroX"
                      : "AeroX Owner"}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Chiqish"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#181C25]">
              {(["uz", "en", "ru"] as AppLanguage[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => handleLanguageChange(lng)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                    language === lng
                      ? "bg-white dark:bg-[#252C3A] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {lng}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleThemeToggle}
              title={isDark ? t.lightMode : t.darkMode}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#181C25] text-slate-600 dark:text-slate-300 hover:text-[#2563EB] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col h-dvh">
        {/* Top Bar */}
        <header className="h-14 shrink-0 flex items-center justify-between gap-3 px-3 sm:px-6 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B0D11]/90 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                {t.nav[view]}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-400">
                ·
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.navDesc[view]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">

            {view === "chat" &&
              activeConversation &&
              activeConversation.messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportChat}
                  className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#2563EB]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.exportChat}</span>
                </button>
              )}
          </div>
        </header>

        {/* Active Studio Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden pb-14 md:pb-0">
          {view === "chat" && (
            <ChatWorkspace
              language={language}
              messages={activeConversation?.messages || []}
              model={model}
              onModelChange={setModel}
              onUpdateMessages={handleUpdateMessages}
              onPreviewHtml={handlePreviewHtml}
              onBeforeSend={handleBeforeSend}
              onPersistTurn={handlePersistTurn}
              isDark={isDark}
              isUltra={true}
              hasResearchAccess={true}
              userName={displayFirstName}
              isOwner={isOwner}
            />
          )}
          {view === "writer" && <WriterStudio language={language} />}
          {view === "planner" && <PlannerStudio language={language} />}
          {view === "code" && (
            <CodeStudio
              language={language}
              code={studioCode}
              onCodeChange={setStudioCode}
            />
          )}
          {view === "vision" && <VisionStudio language={language} />}
          {view === "voice" && <VoiceStudio language={language} />}
          {view === "data" && <DataStudio language={language} />}
          {view === "study" && <StudyStudio language={language} />}
          {view === "research" && <ResearchStudio language={language} />}
          {view === "lab" && <PromptLabStudio language={language} />}
        </main>

        {/* Mobile Bottom Thumb Navigation Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 grid grid-cols-5 h-14 pb-[env(safe-area-inset-bottom)] border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#101319]/95 backdrop-blur-md">
          {(
            [
              { id: "chat", icon: MessageSquare },
              { id: "code", icon: Code2 },
              { id: "vision", icon: FileSearch },
              { id: "voice", icon: AudioWaveform },
            ] as Array<{ id: StudioView; icon: typeof MessageSquare }>
          ).map(({ id, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active
                    ? "text-[#2563EB] dark:text-[#60A5FA]"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="truncate max-w-[64px]">{t.nav[id].split(" ")[0]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <Menu className="w-[18px] h-[18px]" />
            <span>{language === "uz" ? "Menyu" : language === "ru" ? "Меню" : "Menu"}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
