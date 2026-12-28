import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import {
  AudioWaveform,
  BarChart3,
  Brain,
  Code2,
  Download,
  FileCode2,
  FileSearch,
  FileText,
  FolderPlus,
  Globe,
  GraduationCap,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  PenLine,
  Pin,
  Plus,
  Printer,
  Search,
  Share2,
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
import {
  exportChatAsMarkdown,
  exportChatAsPdf,
  exportChatAsTxt,
  exportChatAsWord,
  shareChatText,
} from "./lib/exportChat";
import {
  AEROX_PERSONAS,
  buildMemoryPrompt,
  loadActivePersona,
  loadChatMetaMap,
  loadUserMemory,
  saveActivePersona,
  saveChatMetaMap,
  saveUserMemory,
  type ChatMeta,
  type PersonaId,
  type UserMemoryData,
} from "./lib/personas";
import {
  buildProjectMemoryPrompt,
  loadActiveProjectId,
  loadProjects,
  saveActiveProjectId,
  saveProjects,
  type AeroXProject,
} from "./lib/projects";
import {
  cacheConversationsLocally,
  loadCachedConversations,
} from "./lib/offlineEngine";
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
import { DesignStudio } from "./components/DesignStudio";
import { CodeStudio } from "./components/CodeStudio";
import { VisionStudio } from "./components/VisionStudio";
import { VoiceStudio } from "./components/VoiceStudio";
import { WriterStudio } from "./components/WriterStudio";
import { ResearchStudio } from "./components/ResearchStudio";
import { DataStudio } from "./components/DataStudio";
import { PlannerStudio } from "./components/PlannerStudio";
import { StudyStudio } from "./components/StudyStudio";
import { PromptLabStudio } from "./components/PromptLabStudio";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { MemoryModal } from "./components/MemoryModal";
import { LiveVoiceModal } from "./components/LiveVoiceModal";

const THEME_KEY = "aerox_theme_v1";
const LANG_KEY = "aerox_lang_v1";

function createEmptyConversation(projectId?: string): Conversation {
  return {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "Yangi suhbat",
    messages: [],
    updatedAt: Date.now(),
    projectId: projectId && projectId !== "all" && projectId !== "pinned" ? projectId : undefined,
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
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const cached = loadCachedConversations();
    if (cached.length > 0) return cached;
    return [createEmptyConversation()];
  });
  const [activeId, setActiveId] = useState<string>("");
  const [loadedMsgIds, setLoadedMsgIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [studioCode, setStudioCode] = useState("");
  const [projects, setProjects] = useState<AeroXProject[]>(() => loadProjects());
  const [activeProjectFilter, setActiveProjectFilter] = useState<string>(() =>
    loadActiveProjectId()
  );
  const [chatMetaMap, setChatMetaMap] = useState<Record<string, ChatMeta & { projectId?: string }>>(
    () => loadChatMetaMap()
  );
  const [personaId, setPersonaId] = useState<PersonaId>(() => loadActivePersona());
  const [userMemory, setUserMemory] = useState<UserMemoryData>(() => loadUserMemory());
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryInitialTab, setMemoryInitialTab] = useState<"memory" | "projects" | "telegram">("projects");
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [prefillPrompt, setPrefillPrompt] = useState<string | null>(null);
  const cloudConvIdsRef = useRef<Set<string>>(new Set());
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const activePersona =
    AEROX_PERSONAS.find((p) => p.id === personaId) || AEROX_PERSONAS[0];
  const memoryPromptStr = useMemo(() => buildMemoryPrompt(userMemory), [userMemory]);

  const activeProject = useMemo(() => {
    if (activeProjectFilter === "all" || activeProjectFilter === "pinned") {
      return null;
    }
    return projects.find((p) => p.id === activeProjectFilter) || null;
  }, [projects, activeProjectFilter]);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeId) || conversations[0];
  }, [conversations, activeId]);

  const convProject = useMemo(() => {
    const pid =
      chatMetaMap[activeConversation?.id || ""]?.projectId ||
      activeConversation?.projectId ||
      activeProject?.id;
    return pid ? projects.find((p) => p.id === pid) || null : null;
  }, [activeConversation, chatMetaMap, activeProject, projects]);

  const projectMemoryStr = useMemo(
    () => buildProjectMemoryPrompt(convProject),
    [convProject]
  );

  const t = UI_COPY[language];
  const isOwner = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL
  );
  const displayFirstName =
    user?.displayName?.trim() || user?.email?.split("@")[0] || "";

  // Close export menu safely via document click listener (no blocking fixed backdrop!)
  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [exportOpen]);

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

  // Mirror conversations locally for instant offline access
  useEffect(() => {
    if (conversations.length > 0) {
      cacheConversationsLocally(conversations);
    }
  }, [conversations]);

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
        const cached = loadCachedConversations();
        const cachedById = new Map(cached.map((c) => [c.id, c]));
        const merged = cloudConvs.map((c) => {
          const hit = cachedById.get(c.id);
          return hit && hit.messages.length > 0 ? { ...c, messages: hit.messages } : c;
        });
        const fresh = createEmptyConversation();
        if (merged.length > 0) {
          setConversations([fresh, ...merged]);
          setActiveId(merged[0].id);
        } else if (cached.length > 0) {
          setConversations([fresh, ...cached.filter((c) => c.messages.length > 0)]);
          setActiveId(cached[0].id);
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

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations
      .filter((c) => c.messages.length > 0 || c.id === activeId)
      .filter((c) => !q || c.title.toLowerCase().includes(q))
      .filter((c) => {
        const meta = chatMetaMap[c.id];
        if (activeProjectFilter === "all") return true;
        if (activeProjectFilter === "pinned") return Boolean(meta?.pinned);
        const convPid = meta?.projectId || c.projectId;
        return convPid === activeProjectFilter;
      })
      .sort((a, b) => {
        const pa = chatMetaMap[a.id]?.pinned ? 1 : 0;
        const pb = chatMetaMap[b.id]?.pinned ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return b.updatedAt - a.updatedAt;
      });
  }, [conversations, searchQuery, activeId, activeProjectFilter, chatMetaMap]);

  const updateChatMeta = (
    id: string,
    patch: Partial<ChatMeta & { projectId?: string }>
  ) => {
    setChatMetaMap((prev) => {
      const next = { ...prev, [id]: { ...prev[id], ...patch } };
      saveChatMetaMap(next);
      return next;
    });
  };

  const handleSaveProjects = (next: AeroXProject[]) => {
    setProjects(next);
    saveProjects(next);
  };

  const handleProjectFilterChange = (nextId: string) => {
    setActiveProjectFilter(nextId);
    saveActiveProjectId(nextId);
  };

  const handlePersonaChange = (next: PersonaId) => {
    setPersonaId(next);
    saveActivePersona(next);
  };

  const handleSaveMemory = (next: UserMemoryData) => {
    setUserMemory(next);
    saveUserMemory(next);
  };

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
      if (assistantMsg.isOffline) return; // Keep offline fallback answers local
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
    const targetProjectId =
      activeProjectFilter !== "all" && activeProjectFilter !== "pinned"
        ? activeProjectFilter
        : undefined;
    const fresh = createEmptyConversation(targetProjectId);
    if (targetProjectId) {
      updateChatMeta(fresh.id, { projectId: targetProjectId });
    }
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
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

  const handleShareChat = async () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    setExportOpen(false);
    const res = await shareChatText(activeConversation);
    if (res === "copied") {
      setShareToast(
        language === "uz" ? "Suhbat nusxalandi" : language === "ru" ? "Скопировано" : "Copied"
      );
      window.setTimeout(() => setShareToast(null), 2000);
    }
  };

  const handlePreviewHtml = (html: string) => {
    setStudioCode(html);
    setView("code");
  };

  const openMemoryModal = (tab: "memory" | "projects" | "telegram") => {
    setMemoryInitialTab(tab);
    setMemoryOpen(true);
    setSidebarOpen(false);
  };

  const navItems: Array<{ id: StudioView; icon: typeof MessageSquare }> = [
    { id: "chat", icon: MessageSquare },
    { id: "code", icon: Code2 },
    { id: "design", icon: Palette },
    { id: "vision", icon: FileSearch },
    { id: "voice", icon: AudioWaveform },
    { id: "writer", icon: PenLine },
    { id: "planner", icon: Target },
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
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[274px] shrink-0 flex flex-col border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#101319] transition-transform duration-200 lg:static lg:translate-x-0 ${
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
        <nav className="px-2.5 space-y-0.5 shrink-0 max-h-[34dvh] overflow-y-auto">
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
                className={`w-full min-h-[36px] flex items-center gap-2.5 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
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

        {/* Loyihalar + Chat History + Pins */}
        <div className="flex-1 min-h-0 flex flex-col mt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 pt-2.5">
          <div className="px-3 mb-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {language === "uz" ? "Loyihalar" : language === "ru" ? "Проекты" : "Projects"}
              </span>
              <button
                type="button"
                onClick={() => openMemoryModal("projects")}
                title="Loyiha xotirasini boshqarish"
                className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{language === "uz" ? "Boshqarish" : "Manage"}</span>
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              <button
                type="button"
                onClick={() => handleProjectFilterChange("all")}
                className={`px-2 py-1 rounded-md text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeProjectFilter === "all"
                    ? "bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]"
                    : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                }`}
              >
                {language === "uz" ? "Hammasi" : language === "ru" ? "Все" : "All"}
              </button>
              <button
                type="button"
                onClick={() => handleProjectFilterChange("pinned")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeProjectFilter === "pinned"
                    ? "bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]"
                    : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                }`}
              >
                <Pin className="w-2.5 h-2.5" />
                <span>{language === "uz" ? "Sevimli" : language === "ru" ? "Важные" : "Pinned"}</span>
              </button>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProjectFilterChange(p.id)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeProjectFilter === p.id
                      ? "bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]"
                      : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>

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
                const meta = chatMetaMap[conv.id];
                const projId = meta?.projectId || conv.projectId;
                const proj = projId ? projects.find((p) => p.id === projId) : undefined;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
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
                      className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate cursor-pointer"
                    >
                      {meta?.pinned ? (
                        <Pin className="w-3 h-3 text-[#2563EB] shrink-0 fill-current" />
                      ) : proj ? (
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: proj.color }}
                        />
                      ) : null}
                      <span className="truncate">{conv.title}</span>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateChatMeta(conv.id, { pinned: !meta?.pinned })
                        }
                        title="Pin"
                        className={`p-1 rounded hover:bg-blue-500/15 hover:text-[#2563EB] cursor-pointer ${
                          meta?.pinned
                            ? "text-[#2563EB]"
                            : "text-slate-400 sm:opacity-0 sm:group-hover:opacity-100"
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteChat(conv.id)}
                        title={t.deleteChat}
                        className="p-1 rounded text-slate-400 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-red-500/15 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* PWA Install + Memory + User Profile */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2 shrink-0">
          <PWAInstallButton language={language} />

          <button
            type="button"
            onClick={() => openMemoryModal("projects")}
            className="w-full min-h-[36px] inline-flex items-center gap-2 px-3 rounded-xl bg-slate-100 dark:bg-[#181C25] hover:bg-slate-200/80 dark:hover:bg-[#1F2532] text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Brain className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span className="truncate">
              {language === "uz"
                ? "Loyihalar xotirasi & Telegram"
                : language === "ru"
                ? "Память проектов и Telegram"
                : "Project Memory & Telegram"}
            </span>
          </button>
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
        {/* Top Bar — relative z-30 keeps dropdown cleanly above main content */}
        <header className="relative z-30 h-14 shrink-0 flex items-center justify-between gap-3 px-3 sm:px-6 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B0D11]/90 backdrop-blur-sm">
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
              {view === "chat" && convProject && (
                <button
                  type="button"
                  onClick={() => openMemoryModal("projects")}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#181C25] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: convProject.color }}
                  />
                  <span>{convProject.name}</span>
                </button>
              )}
              <span aria-hidden="true" className="hidden sm:inline text-slate-400">
                ·
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.navDesc[view]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton language={language} compact />
            </div>

            {view === "chat" &&
              activeConversation &&
              activeConversation.messages.length > 0 && (
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    onClick={() => setExportOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#2563EB]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.exportChat}</span>
                  </button>
                  {exportOpen && (
                    <div className="absolute right-0 mt-1.5 w-48 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141821] shadow-xl p-1.5 space-y-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setExportOpen(false);
                          exportChatAsPdf(activeConversation);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>PDF (chop etish)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportOpen(false);
                          exportChatAsMarkdown(activeConversation);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Markdown (.md)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportOpen(false);
                          exportChatAsTxt(activeConversation);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-cyan-500" />
                        <span>Oddiy matn (.txt)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportOpen(false);
                          exportChatAsWord(activeConversation);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Word (.doc)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShareChat()}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-amber-500" />
                        <span>Ulashish / Nusxa</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
          </div>
        </header>

        {/* Active Studio Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
          {view === "chat" && (
            <ChatWorkspace
              language={language}
              messages={activeConversation?.messages || []}
              allConversations={conversations}
              model={model}
              onModelChange={setModel}
              onUpdateMessages={handleUpdateMessages}
              onPreviewHtml={handlePreviewHtml}
              onBeforeSend={handleBeforeSend}
              onPersistTurn={handlePersistTurn}
              isDark={isDark}
              isUltra={true}
              hasResearchAccess={true}
              userName={userMemory.name.trim() || displayFirstName}
              isOwner={isOwner}
              personaId={personaId}
              personaPrompt={activePersona.prompt}
              userMemory={memoryPromptStr}
              projectName={convProject?.name}
              projectColor={convProject?.color}
              projectMemory={projectMemoryStr}
              prefillPrompt={prefillPrompt}
              onClearPrefill={() => setPrefillPrompt(null)}
              onPersonaChange={handlePersonaChange}
              onOpenView={(v) => setView(v)}
              onOpenLiveVoice={() => setLiveVoiceOpen(true)}
              onOpenMemory={() => openMemoryModal("projects")}
            />
          )}
          {view === "design" && <DesignStudio language={language} />}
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
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 grid grid-cols-5 h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#101319]/95 backdrop-blur-md">
          {(
            [
              { id: "chat", icon: MessageSquare },
              { id: "code", icon: Code2 },
              { id: "design", icon: Palette },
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

      {/* Share toast */}
      {shareToast && (
        <div className="fixed top-16 right-4 z-[70] pointer-events-none rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3.5 py-2 text-xs font-semibold shadow-lg">
          {shareToast}
        </div>
      )}

      {/* Offline banner + notes/templates drawer */}
      <OfflineIndicator
        language={language}
        onUseTemplate={(tplPrompt) => {
          setView("chat");
          setPrefillPrompt(tplPrompt);
        }}
      />

      {/* Project Memory, Global Memory & Telegram Modal */}
      <MemoryModal
        open={memoryOpen}
        language={language}
        memory={userMemory}
        projects={projects}
        activeProjectId={activeProjectFilter}
        initialTab={memoryInitialTab}
        onSaveMemory={handleSaveMemory}
        onSaveProjects={handleSaveProjects}
        onClose={() => setMemoryOpen(false)}
      />

      {/* Live Voice Conversation Modal */}
      <LiveVoiceModal
        open={liveVoiceOpen}
        language={language}
        personaPrompt={activePersona.prompt}
        userMemory={[projectMemoryStr, memoryPromptStr].filter(Boolean).join("\n")}
        onClose={() => setLiveVoiceOpen(false)}
        onTurnComplete={(userText, aiText) => {
          const uMsg: ChatMessage = {
            id: `u-v-${Date.now()}`,
            role: "user",
            text: userText,
            createdAt: Date.now(),
          };
          const aMsg: ChatMessage = {
            id: `a-v-${Date.now() + 1}`,
            role: "assistant",
            text: aiText,
            model,
            createdAt: Date.now() + 1,
          };
          handleUpdateMessages((prev) => [...prev, uMsg, aMsg]);
          handlePersistTurn(uMsg, aMsg);
        }}
      />
    </div>
  );
}
