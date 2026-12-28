import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowUp,
  AudioLines,
  Brain,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Check,
  ExternalLink,
  FileText,
  Globe,
  LineChart,
  MapPin,
  Mic,
  Palette,
  Paperclip,
  Pause,
  Pencil,
  Play,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  WifiOff,
  X,
  Loader2,
  RotateCcw,
} from "lucide-react";
import {
  AEROX_MODELS,
  HERO_BACKDROP_DARK,
  HERO_BACKDROP_LIGHT,
  type AeroXModelId,
  type AppLanguage,
  type Attachment,
  type ChatMessage,
  type Conversation,
  type GroundedPlace,
  type GroundedSource,
  type ReasoningMode,
  type StudioView,
  type ThinkingLevel,
} from "../types";
import { UI_COPY } from "../i18n";
import {
  blobToBase64,
  formatBytes,
  readFileAsAttachment,
  safeExternalUrl,
} from "../lib/files";
import { AEROX_PERSONAS, type PersonaId } from "../lib/personas";
import { buildOfflineReply, isNetworkError } from "../lib/offlineEngine";
import { AeroXLogo } from "./AeroXLogo";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { PWAInstallButton } from "./PWAInstallButton";
import { readJsonSafe } from "../lib/api";

interface ChatWorkspaceProps {
  language: AppLanguage;
  messages: ChatMessage[];
  allConversations?: Conversation[];
  model: AeroXModelId;
  onModelChange: (model: AeroXModelId) => void;
  onUpdateMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void;
  onPreviewHtml: (html: string) => void;
  onBeforeSend?: () => boolean;
  onPersistTurn?: (userMsg: ChatMessage, assistantMsg: ChatMessage) => void;
  isDark: boolean;
  isUltra?: boolean;
  hasResearchAccess?: boolean;
  onRequireUpgrade?: (reason?: "plans" | "tokens") => void;
  userName?: string;
  isOwner?: boolean;
  personaId?: PersonaId;
  personaPrompt?: string;
  userMemory?: string;
  projectName?: string;
  projectColor?: string;
  projectMemory?: string;
  prefillPrompt?: string | null;
  onClearPrefill?: () => void;
  onPersonaChange?: (id: PersonaId) => void;
  onOpenView?: (view: StudioView) => void;
  onOpenLiveVoice?: () => void;
  onOpenMemory?: () => void;
}

export function ChatWorkspace({
  language,
  messages,
  allConversations = [],
  model,
  onModelChange,
  onUpdateMessages,
  onPreviewHtml,
  onBeforeSend,
  onPersistTurn,
  isDark,
  isUltra = false,
  hasResearchAccess = false,
  onRequireUpgrade,
  userName,
  isOwner = false,
  personaId = "general",
  personaPrompt = "",
  userMemory = "",
  projectName,
  projectColor,
  projectMemory = "",
  prefillPrompt,
  onClearPrefill,
  onPersonaChange,
  onOpenView,
  onOpenLiveVoice,
  onOpenMemory,
}: ChatWorkspaceProps) {
  const t = UI_COPY[language];
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [reasoningMode, setReasoningMode] = useState<ReasoningMode>("fast");
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>("low");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [showInstructions, setShowInstructions] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openThoughts, setOpenThoughts] = useState<Record<string, boolean>>({});
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isTtsPaused, setIsTtsPaused] = useState(false);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [showScrollDown, setShowScrollDown] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const speechBaseInputRef = useRef("");
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const activeModelMeta =
    AEROX_MODELS.find((m) => m.id === model) || AEROX_MODELS[0];

  useEffect(() => {
    setHeroImgFailed(false);
  }, [isDark]);

  useEffect(() => {
    if (reasoningMode !== "minimal" && !activeModelMeta.supportsMinimal && thinkingLevel === "minimal") {
      setThinkingLevel("low");
    }
  }, [activeModelMeta.supportsMinimal, thinkingLevel, reasoningMode]);

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onClearPrefill?.();
      textareaRef.current?.focus();
    }
  }, [prefillPrompt, onClearPrefill]);

  useEffect(() => {
    if (isNearBottomRef.current) {
      scrollEndRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      audioPlayerRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = dist < 140;
    isNearBottomRef.current = near;
    setShowScrollDown(!near && messages.length > 0);
  };

  const scrollToBottom = () => {
    isNearBottomRef.current = true;
    setShowScrollDown(false);
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const selectReasoningMode = (next: ReasoningMode) => {
    setReasoningMode(next);
    if (next === "minimal") {
      onModelChange("gemini-3.5-flash-lite");
      setThinkingLevel("minimal");
    } else if (next === "fast") {
      onModelChange("gemini-3.5-flash-lite");
      setThinkingLevel("low");
    } else {
      onModelChange("gemini-4-hydrogen");
      setThinkingLevel("high");
    }
  };

  const showError = (msg: string) => {
    setErrorToast(msg);
    window.setTimeout(() => {
      setErrorToast((prev) => (prev === msg ? null : prev));
    }, 5000);
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    try {
      const parsed: Attachment[] = [];
      for (const file of Array.from(fileList).slice(0, 6)) {
        parsed.push(await readFileAsAttachment(file));
      }
      setAttachments((prev) => [...prev, ...parsed].slice(0, 8));
    } catch (err) {
      showError(err instanceof Error ? err.message : "Fayl yuklashda xatolik.");
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const getCoords = (): Promise<{ latitude: number; longitude: number } | null> => {
    if (!navigator.geolocation) return Promise.resolve(null);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve(null),
        { timeout: 3500 }
      );
    });
  };

  const sendMessage = async (
    overrideText?: string,
    historyOverride?: Array<{ role: "user" | "assistant"; text: string }>
  ) => {
    const textToSend = (overrideText ?? input).trim();
    if ((!textToSend && attachments.length === 0) || isStreaming) return;
    if (onBeforeSend && !onBeforeSend()) return;

    const currentAttachments = overrideText ? [] : [...attachments];
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: textToSend,
      attachments: currentAttachments.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        kind: a.kind,
        previewUrl: a.previewUrl,
      })),
      createdAt: Date.now(),
    };

    const isDeep = reasoningMode === "deep";
    const assistantId = `a-${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      text: "",
      thought: "",
      model,
      mode: reasoningMode,
      createdAt: Date.now() + 1,
    };

    const historySnapshot =
      historyOverride ??
      messages
        .filter((m) => !m.isError && !m.isOffline && m.text.trim())
        .slice(-14)
        .map((m) => ({ role: m.role, text: m.text }));

    isNearBottomRef.current = true;
    onUpdateMessages((prev) => [...prev, userMsg, assistantMsg]);
    if (!overrideText) {
      setInput("");
      setAttachments([]);
    }

    // Immediate offline fallback when disconnected (switches back to cloud automatically when online)
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const offlineText = buildOfflineReply(textToSend, language, allConversations);
      onUpdateMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: offlineText, isOffline: true } : m
        )
      );
      return;
    }

    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;
    let idleTimer: number | undefined;
    const resetIdleTimer = () => {
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 48000);
    };
    resetIdleTimer();

    try {
      const effectiveMaps = useMaps && hasResearchAccess;
      const effectiveSearch = useSearch && hasResearchAccess;
      const effectiveModel = isDeep
        ? "gemini-4-hydrogen"
        : model === "gemini-4-hydrogen" && !isUltra
        ? "gemini-helium"
        : model;
      const coords = effectiveMaps ? await getCoords() : null;
      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          history: historySnapshot,
          model: effectiveModel,
          thinkingLevel: isDeep ? "high" : thinkingLevel,
          deepAnalysis: isDeep,
          useSearch: effectiveSearch,
          useMaps: effectiveMaps,
          coords,
          systemPrompt,
          personaPrompt,
          userMemory,
          projectMemory,
          language,
          attachments: currentAttachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            data: a.data,
            kind: a.kind,
            textContent: a.textContent,
          })),
        }),
        signal: controller.signal,
      });

      if (!resp.ok || !resp.body) {
        const errData = await resp.json().catch(() => ({}));
        if (resp.status === 429) {
          throw new Error(
            language === "uz"
              ? "So'rovlar limiti vaqtincha tugadi (429). Biroz kutib, qayta urinib ko'ring."
              : language === "ru"
              ? "Лимит запросов временно исчерпан (429). Подождите немного и повторите."
              : "Rate limit reached (429). Please wait a moment and try again."
          );
        }
        throw new Error(errData.error || `Server xatosi (${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulatedText = "";
      let accumulatedThought = "";

      const processBlock = (rawBlock: string) => {
        const lines = rawBlock.split("\n");
        for (const l of lines) {
          if (!l.startsWith("data:")) continue;
          const jsonStr = l.slice(5).trim();
          if (!jsonStr) continue;
          let payload: {
            type?: string;
            text?: string;
            message?: string;
            sources?: GroundedSource[];
            places?: GroundedPlace[];
          };
          try {
            payload = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (payload.type === "delta" && payload.text) {
            accumulatedText += payload.text;
            const deltaText = payload.text;
            onUpdateMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: m.text + deltaText } : m
              )
            );
          } else if (payload.type === "thought" && payload.text) {
            accumulatedThought += payload.text;
            const thoughtText = payload.text;
            onUpdateMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, thought: (m.thought || "") + thoughtText }
                  : m
              )
            );
          } else if (payload.type === "sources" && payload.sources) {
            onUpdateMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, sources: payload.sources } : m
              )
            );
          } else if (payload.type === "places" && payload.places) {
            onUpdateMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, places: payload.places } : m
              )
            );
          } else if (payload.type === "interrupted") {
            onUpdateMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, interrupted: true } : m
              )
            );
          } else if (payload.type === "error") {
            throw new Error(payload.message || "Javob olishda xatolik.");
          }
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetIdleTimer();
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";
        for (const rawBlock of events) {
          processBlock(rawBlock);
        }
      }

      if (buffer.trim()) {
        processBlock(buffer);
      }

      if (!accumulatedText.trim()) {
        throw new Error(
          language === "uz"
            ? "Javob bo'sh keldi. Iltimos, qayta urinib ko'ring."
            : language === "ru"
            ? "Получен пустой ответ. Попробуйте ещё раз."
            : "Empty response received. Please try again."
        );
      }

      if (onPersistTurn && accumulatedText.trim()) {
        onPersistTurn(userMsg, {
          ...assistantMsg,
          text: accumulatedText,
          thought: accumulatedThought || undefined,
        });
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError" && !timedOut) {
        // User stopped streaming cleanly
      } else if (isNetworkError(err)) {
        const offlineText = buildOfflineReply(textToSend, language, allConversations);
        onUpdateMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: offlineText, isOffline: true } : m
          )
        );
      } else {
        const message = timedOut
          ? language === "uz"
            ? "Javob olish vaqti tugadi. Qayta urinib ko'ring."
            : language === "ru"
            ? "Время ожидания ответа истекло. Попробуйте ещё раз."
            : "Response timed out. Please try again."
          : err instanceof Error
          ? err.message
          : "Ulanishda xatolik yuz berdi.";
        onUpdateMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: m.text || message,
                  isError: !m.text,
                  interrupted: Boolean(m.text),
                }
              : m
          )
        );
        showError(message);
      }
    } finally {
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const startMediaRecorderFallback = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size < 400) return;
        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const resp = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: base64,
              mimeType: blob.type || "audio/webm",
            }),
          });
          const data = await readJsonSafe<{ text?: string; error?: string }>(resp);
          if (!resp.ok) throw new Error(data.error || "Ovozni tanishda xato.");
          if (data.text) {
            setInput((prev) => (prev ? `${prev} ${data.text}` : data.text!));
          }
        } catch (err) {
          showError(err instanceof Error ? err.message : "Ovozni tanib bo'lmadi.");
        } finally {
          setIsTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      showError("Mikrofonga ruxsat berilmadi.");
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (isRecording) {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
      }
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    // Prefer continuous live Web Speech API for Uzbek / Russian / English streaming dictation
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (ev: {
          resultIndex: number;
          results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
        }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (ev: {
          resultIndex: number;
          results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
        }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = language === "uz" ? "uz-UZ" : language === "ru" ? "ru-RU" : "en-US";
        rec.continuous = true;
        rec.interimResults = true;
        speechBaseInputRef.current = input.trim();

        rec.onresult = (ev) => {
          let finalText = "";
          let interimText = "";
          for (let i = 0; i < ev.results.length; i++) {
            const res = ev.results[i];
            const piece = res?.[0]?.transcript || "";
            if (res.isFinal) finalText += `${piece} `;
            else interimText += piece;
          }
          const combined = [speechBaseInputRef.current, finalText.trim(), interimText.trim()]
            .filter(Boolean)
            .join(" ");
          setInput(combined);
        };

        rec.onerror = (ev) => {
          speechRecRef.current = null;
          setIsRecording(false);
          // Fallback seamlessly to server-side Gemini audio transcription if Uzbek Web Speech isn't supported
          if (ev.error === "language-not-supported" || ev.error === "service-not-allowed") {
            void startMediaRecorderFallback();
          } else if (ev.error && ev.error !== "aborted" && ev.error !== "no-speech") {
            void startMediaRecorderFallback();
          }
        };

        rec.onend = () => {
          speechRecRef.current = null;
          setIsRecording(false);
        };

        speechRecRef.current = rec;
        rec.start();
        setIsRecording(true);
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    await startMediaRecorderFallback();
  };

  const stopAllSpeech = () => {
    audioPlayerRef.current?.pause();
    audioPlayerRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
    setIsTtsPaused(false);
  };

  const handleTogglePauseTts = () => {
    const audio = audioPlayerRef.current;
    if (audio) {
      if (isTtsPaused) {
        void audio.play();
        setIsTtsPaused(false);
      } else {
        audio.pause();
        setIsTtsPaused(true);
      }
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (isTtsPaused) {
        window.speechSynthesis.resume();
        setIsTtsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsTtsPaused(true);
      }
    }
  };

  const speakWithBrowserFallback = (msgId: string, plainText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(plainText);
    utter.lang = language === "uz" ? "uz-UZ" : language === "ru" ? "ru-RU" : "en-US";
    utter.rate = 1.0;
    utter.onend = () => {
      setSpeakingMsgId(null);
      setIsTtsPaused(false);
    };
    utter.onerror = () => {
      setSpeakingMsgId(null);
      setIsTtsPaused(false);
    };
    setSpeakingMsgId(msgId);
    setIsTtsPaused(false);
    window.speechSynthesis.speak(utter);
    return true;
  };

  const handleSpeak = async (msg: ChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopAllSpeech();
      return;
    }
    stopAllSpeech();
    const plainText = msg.text
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/\$\$[\s\S]*?\$\$/g, " ")
      .replace(/[#*_`>$\\]/g, "")
      .trim()
      .slice(0, 2200);
    if (!plainText) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      speakWithBrowserFallback(msg.id, plainText);
      return;
    }

    setLoadingTtsId(msg.id);
    try {
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          text: plainText,
          voice: "Kore",
          style: "Clear, calm, natural Uzbek-friendly assistant",
        }),
      });
      const data = await readJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>(resp);
      if (!resp.ok || !data.audioBase64) {
        if (!speakWithBrowserFallback(msg.id, plainText)) {
          throw new Error(data.error || "Ovoz yaratishda xatolik.");
        }
        return;
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audioPlayerRef.current = audio;
      setSpeakingMsgId(msg.id);
      setIsTtsPaused(false);
      audio.onended = () => {
        setSpeakingMsgId(null);
        setIsTtsPaused(false);
      };
      audio.onerror = () => {
        setSpeakingMsgId(null);
        setIsTtsPaused(false);
      };
      await audio.play();
    } catch (err) {
      if (!speakWithBrowserFallback(msg.id, plainText)) {
        showError(err instanceof Error ? err.message : "Ovoz ijro etilmadi.");
      }
    } finally {
      setLoadingTtsId(null);
    }
  };

  const handleRegenerate = () => {
    if (isStreaming) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const actualIdx = messages.length - 1 - lastUserIdx;
    const lastUserText = messages[actualIdx].text;
    const hist = messages
      .slice(0, actualIdx)
      .filter((m) => !m.isError && m.text.trim())
      .slice(-14)
      .map((m) => ({ role: m.role, text: m.text }));
    onUpdateMessages((prev) => prev.slice(0, actualIdx));
    window.setTimeout(() => void sendMessage(lastUserText, hist), 0);
  };

  const handleContinueMessage = (msg: ChatMessage) => {
    if (isStreaming || !msg.text.trim()) return;
    onUpdateMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, interrupted: false } : m))
    );
    void sendMessage(
      language === "uz"
        ? "Oldingi javobni to'xtagan joyidan takrorlamasdan davom ettir."
        : language === "ru"
        ? "Продолжи предыдущий ответ с места остановки, без повторений."
        : "Continue your previous response from where it stopped without repeating."
    );
  };

  const handleSaveEdit = (idx: number) => {
    const clean = editingText.trim();
    if (!clean || isStreaming) return;
    const hist = messages
      .slice(0, idx)
      .filter((m) => !m.isError && m.text.trim())
      .slice(-14)
      .map((m) => ({ role: m.role, text: m.text }));
    setEditingMsgId(null);
    setEditingText("");
    onUpdateMessages((prev) => prev.slice(0, idx));
    window.setTimeout(() => void sendMessage(clean, hist), 0);
  };

  const backdropSrc = isDark ? HERO_BACKDROP_DARK : HERO_BACKDROP_LIGHT;

  return (
    <div
      className="relative flex flex-col h-full min-h-0"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-4 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#2563EB] bg-[#2563EB]/10 backdrop-blur-sm pointer-events-none">
          <div className="text-center">
            <Paperclip className="w-8 h-8 mx-auto mb-2 text-[#2563EB]" />
            <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {t.attachFile}
            </p>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {errorToast && (
        <div className="fixed bottom-20 md:bottom-24 left-3 right-3 sm:left-auto sm:right-6 z-50 sm:max-w-sm rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#181C25] px-4 py-3 text-sm text-red-700 dark:text-red-300 shadow-lg flex items-start gap-3">
          <span className="flex-1">{errorToast}</span>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-6 lg:px-8 py-4 sm:py-6"
      >
        {messages.length === 0 ? (
          <div className="max-w-4xl mx-auto flex flex-col justify-center min-h-[calc(100%-1rem)] space-y-4 sm:space-y-5">
            {/* Hero Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800/90 min-h-[175px] sm:min-h-[220px] flex items-end">
              {!heroImgFailed ? (
                <img
                  src={backdropSrc}
                  alt="AeroX architectural sculpture"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#111827] to-[#1E3A8A]/40" />
              )}
              <div
                className={`absolute inset-0 ${
                  isDark
                    ? "bg-gradient-to-t from-[#0B0D11]/95 via-[#0B0D11]/60 to-transparent"
                    : "bg-gradient-to-t from-white/95 via-white/75 to-white/15"
                }`}
              />
              <div className="relative z-10 p-4 sm:p-7 max-w-2xl w-full">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <AeroXLogo size={26} />
                    <span className="font-display text-sm font-semibold tracking-tight text-slate-800 dark:text-slate-200">
                      AeroX
                    </span>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {activeModelMeta.shortLabel}
                    </span>
                  </div>
                  {onOpenMemory && (
                    <button
                      type="button"
                      onClick={onOpenMemory}
                      className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg bg-white/80 dark:bg-[#141821]/80 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700/80 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#2563EB]/60 cursor-pointer"
                    >
                      {projectName ? (
                        <>
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: projectColor || "#2563EB" }}
                          />
                          <span>{projectName}</span>
                        </>
                      ) : (
                        <>
                          <Brain className="w-3.5 h-3.5 text-[#2563EB]" />
                          <span className="hidden sm:inline">
                            {language === "uz" ? "Loyihalar" : language === "ru" ? "Проекты" : "Projects"}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <h1
                  className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight mb-1.5"
                  style={{ textWrap: "balance" }}
                >
                  {userName
                    ? language === "uz"
                      ? `Salom, ${userName.split(" ")[0]}!`
                      : language === "ru"
                      ? `Привет, ${userName.split(" ")[0]}!`
                      : `Hi, ${userName.split(" ")[0]}!`
                    : t.welcomeTitle}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  {isOwner
                    ? language === "uz"
                      ? "AeroX sizni tanidi — platforma egasi sifatida kirdingiz. Bugun nima yaratamiz?"
                      : language === "ru"
                      ? "AeroX узнал вас — владелец платформы. Что создадим сегодня?"
                      : "AeroX recognizes you as the platform owner. What shall we create today?"
                    : t.welcomeSubtitle}
                </p>
              </div>
            </div>

            {/* Mobile PWA Install Prompt */}
            <div className="sm:hidden">
              <PWAInstallButton language={language} />
            </div>

            {/* Persona Selector Strip */}
            {onPersonaChange && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
                {AEROX_PERSONAS.map((p) => {
                  const active = personaId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onPersonaChange(p.id)}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                        active
                          ? "bg-[#2563EB] border-[#2563EB] text-white"
                          : "bg-white dark:bg-[#12151C] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#2563EB]/50"
                      }`}
                    >
                      {p.label[language]}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Action Cards (Phone-friendly 2x2) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenView?.("design")}
                className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 p-3.5 text-left transition-colors cursor-pointer min-h-[86px]"
              >
                <div className="w-8 h-8 rounded-xl bg-blue-500/12 text-[#2563EB] flex items-center justify-center">
                  <Palette className="w-4 h-4" />
                </div>
                <span className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  {language === "uz" ? "Rasm va dizayn" : language === "ru" ? "Дизайн-студия" : "Design Studio"}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    language === "uz"
                      ? "y = x^2 - 4x + 3 funksiyaning grafigini interaktiv chizib, ildizlari va uchini topib ber"
                      : "Plot y = x^2 - 4*x + 3 interactively and find its roots and vertex"
                  )
                }
                className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 p-3.5 text-left transition-colors cursor-pointer min-h-[86px]"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center">
                  <LineChart className="w-4 h-4" />
                </div>
                <span className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  {language === "uz" ? "Grafik chizish" : language === "ru" ? "Графики" : "Plot Graphs"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenLiveVoice?.()}
                className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 p-3.5 text-left transition-colors cursor-pointer min-h-[86px]"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-500 flex items-center justify-center">
                  <AudioLines className="w-4 h-4" />
                </div>
                <span className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  {language === "uz" ? "Jonli ovoz" : language === "ru" ? "Живой голос" : "Live Voice"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenView?.("code")}
                className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 p-3.5 text-left transition-colors cursor-pointer min-h-[86px]"
              >
                <div className="w-8 h-8 rounded-xl bg-indigo-500/12 text-indigo-500 flex items-center justify-center">
                  <Code2 className="w-4 h-4" />
                </div>
                <span className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  {language === "uz" ? "Kod studiyasi" : language === "ru" ? "Код-студия" : "Code Studio"}
                </span>
              </button>
            </div>

            {/* Starter Prompts Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {t.starters.map((starter) => (
                <button
                  key={starter.title}
                  type="button"
                  onClick={() => void sendMessage(starter.prompt)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 dark:hover:border-[#3B82F6]/60 px-4 py-3.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {starter.title}
                    </span>
                    <ArrowUp className="w-4 h-4 text-slate-400 rotate-45 group-hover:text-[#2563EB] transition-colors shrink-0" />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                    {starter.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6 pb-4">
            {messages.map((msg, idx) => {
              const isLastAssistant =
                msg.role === "assistant" && idx === messages.length - 1;
              const thoughtOpen = Boolean(openThoughts[msg.id]);

              if (msg.role === "user") {
                const isEditing = editingMsgId === msg.id;
                return (
                  <div key={msg.id} className="group flex flex-col items-end gap-1">
                    {isEditing ? (
                      <div className="w-full max-w-[92%] sm:max-w-[78%] rounded-2xl border border-[#2563EB] bg-white dark:bg-[#12161E] p-3 space-y-2 shadow-sm">
                        <textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          rows={3}
                          className="w-full resize-none bg-transparent text-[15px] text-slate-900 dark:text-white focus:outline-none"
                          autoFocus
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(null);
                              setEditingText("");
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {language === "uz" ? "Bekor" : language === "ru" ? "Отмена" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(idx)}
                            className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                          >
                            {language === "uz" ? "Qayta yuborish" : language === "ru" ? "Отправить" : "Resend"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="max-w-[88%] sm:max-w-[76%] rounded-2xl bg-[#2563EB] text-white px-4 py-3 text-[15px] leading-relaxed">
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mb-2">
                              {msg.attachments.map((att, aIdx) =>
                                att.previewUrl ? (
                                  <img
                                    key={`${att.name}-${aIdx}`}
                                    src={att.previewUrl}
                                    alt={att.name}
                                    className="h-24 w-auto rounded-lg object-cover border border-white/20"
                                  />
                                ) : (
                                  <div
                                    key={`${att.name}-${aIdx}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs"
                                  >
                                    <FileText className="w-3.5 h-3.5 shrink-0" />
                                    <span className="max-w-[160px] truncate">{att.name}</span>
                                  </div>
                                )
                              )}
                            </div>
                          )}
                          {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                        </div>
                        {msg.text && !isStreaming && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.text);
                            }}
                            title="Tahrirlash"
                            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-opacity cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{language === "uz" ? "Tahrirlash" : language === "ru" ? "Изменить" : "Edit"}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-3.5">
                  <AeroXLogo size={28} className="mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                      <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                        AeroX
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {msg.mode === "deep"
                          ? language === "uz"
                            ? "Chuqur tahlil"
                            : language === "ru"
                            ? "Глубокий анализ"
                            : "Deep Analysis"
                          : AEROX_MODELS.find((m) => m.id === msg.model)?.shortLabel ||
                            activeModelMeta.shortLabel}
                      </span>
                      {msg.isOffline && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-semibold">
                          <WifiOff className="w-2.5 h-2.5" />
                          <span>Oflayn</span>
                        </span>
                      )}
                    </div>

                    {/* Thought summary */}
                    {msg.thought && (
                      <div className="mb-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#12151C] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenThoughts((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          <span>{t.reasoning}</span>
                          {thoughtOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {thoughtOpen && (
                          <div className="px-3.5 pb-3 pt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap border-t border-slate-200/60 dark:border-slate-800/70">
                            {msg.thought}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Message body */}
                    {msg.text ? (
                      <div
                        className={
                          msg.isError
                            ? "rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300"
                            : "text-slate-900 dark:text-slate-100"
                        }
                      >
                        <MarkdownRenderer
                          content={msg.text}
                          copyLabel={t.copy}
                          copiedLabel={t.copied}
                          previewLabel={t.previewCode}
                          onPreviewHtml={onPreviewHtml}
                        />
                      </div>
                    ) : isStreaming && isLastAssistant ? (
                      <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 py-1">
                        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                        <span>{t.thinking}...</span>
                      </div>
                    ) : null}

                    {/* Grounded Web Sources */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                          {t.sources} ({msg.sources.length})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {msg.sources.map((src, sIdx) => {
                            const safe = safeExternalUrl(src.url);
                            if (!safe) return null;
                            let host = safe;
                            try {
                              host = new URL(safe).hostname.replace(/^www\./, "");
                            } catch {
                              // ignore
                            }
                            return (
                              <a
                                key={`${safe}-${sIdx}`}
                                href={safe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 transition-colors max-w-[260px]"
                              >
                                <Globe className="w-3 h-3 text-[#2563EB] shrink-0" />
                                <span className="truncate">{src.title || host}</span>
                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Grounded Maps Places */}
                    {msg.places && msg.places.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                          {t.places} ({msg.places.length})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.places.map((place, pIdx) => {
                            const safe = safeExternalUrl(place.url);
                            if (!safe) return null;
                            return (
                              <a
                                key={`${safe}-${pIdx}`}
                                href={safe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex flex-col gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] hover:border-[#2563EB]/50 px-3 py-2 text-xs transition-colors"
                              >
                                <div className="flex items-center justify-between gap-2 text-slate-900 dark:text-slate-100 font-medium">
                                  <span className="inline-flex items-center gap-1.5 truncate">
                                    <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                                    <span className="truncate">
                                      {place.name || "Google Maps"}
                                    </span>
                                  </span>
                                  <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                                </div>
                                {place.snippets && place.snippets[0] && (
                                  <p className="text-slate-500 dark:text-slate-400 line-clamp-2">
                                    {place.snippets[0]}
                                  </p>
                                )}
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Interrupted stream continue button */}
                    {msg.interrupted && !(isStreaming && isLastAssistant) && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => handleContinueMessage(msg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-500/20 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5 rotate-90" />
                          <span>
                            {language === "uz"
                              ? "Javobni davom ettirish"
                              : language === "ru"
                              ? "Продолжить ответ"
                              : "Continue response"}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Error Retry Button */}
                    {msg.isError && !(isStreaming && isLastAssistant) && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={handleRegenerate}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-500/20 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>
                            {language === "uz"
                              ? "Qayta urinish"
                              : language === "ru"
                              ? "Повторить"
                              : "Retry"}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Message Actions */}
                    {msg.text && !msg.isError && !(isStreaming && isLastAssistant) && (
                      <div className="flex items-center flex-wrap gap-1 mt-2.5">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.text)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === msg.id ? t.copied : t.copy}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleSpeak(msg)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {loadingTtsId === msg.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : speakingMsgId === msg.id ? (
                            <Square className="w-3 h-3 fill-current text-[#2563EB]" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {speakingMsgId === msg.id ? t.stopAudio : t.readAloud}
                          </span>
                        </button>

                        {speakingMsgId === msg.id && (
                          <button
                            type="button"
                            onClick={handleTogglePauseTts}
                            title={isTtsPaused ? "Davom ettirish" : "Pauza"}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium bg-[#2563EB]/12 text-[#2563EB] hover:bg-[#2563EB]/20 transition-colors cursor-pointer shrink-0"
                          >
                            {isTtsPaused ? (
                              <Play className="w-3 h-3 fill-current" />
                            ) : (
                              <Pause className="w-3 h-3 fill-current" />
                            )}
                            <span>{isTtsPaused ? "Davom" : "Pauza"}</span>
                          </button>
                        )}

                        {isLastAssistant && (
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            title="Qayta yaratish"
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={scrollEndRef} />
          </div>
        )}

        {showScrollDown && (
          <div className="sticky bottom-3 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={scrollToBottom}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/90 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-semibold shadow-lg cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{language === "uz" ? "Pastga" : "Bottom"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-slate-200/80 dark:border-slate-800/80 bg-[#F7F8FA]/95 dark:bg-[#0B0D11]/95 backdrop-blur-sm px-2.5 sm:px-6 lg:px-8 py-2.5 sm:py-3">
        <div className="max-w-3xl mx-auto">
          {/* Custom System Instructions drawer */}
          {showInstructions && (
            <div className="mb-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-3">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.instructions}
                </label>
                <button
                  type="button"
                  onClick={() => setShowInstructions(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                rows={2}
                placeholder={t.instructionsPlaceholder}
                className="w-full resize-none bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          )}

          {/* Main Input Box */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] focus-within:border-[#2563EB] dark:focus-within:border-[#3B82F6] transition-colors">
            {/* Attachment Previews */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 px-3.5 pt-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative group flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-2.5 py-1.5 text-xs"
                  >
                    {att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="w-7 h-7 rounded object-cover"
                      />
                    ) : (
                      <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
                    )}
                    <div className="max-w-[140px]">
                      <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {formatBytes(att.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="ml-1 text-slate-400 hover:text-red-500 cursor-pointer"
                      aria-label="Remove attachment"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder={isTranscribing ? t.transcribing : t.inputPlaceholder}
              className="w-full resize-none bg-transparent px-3.5 sm:px-4 pt-3 pb-2 text-[16px] sm:text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-[180px]"
            />

            {/* Bottom Controls Bar */}
            <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-2.5 pb-2 sm:pb-2.5 pt-1">
              <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto min-w-0 flex-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  accept="image/*,audio/*,video/*,.pdf,.txt,.md,.csv,.json,.xml,.js,.ts,.tsx,.py,.html,.css,.sql"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    void handleFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={t.attachFile}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleVoiceRecord()}
                  title={isRecording ? t.stopRecording : t.recordVoice}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer shrink-0 ${
                    isRecording
                      ? "bg-red-500/15 text-red-600 dark:text-red-400"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {isTranscribing ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                  ) : isRecording ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                {onOpenLiveVoice && (
                  <button
                    type="button"
                    onClick={onOpenLiveVoice}
                    title={
                      language === "uz"
                        ? "Jonli ovozli suhbat"
                        : language === "ru"
                        ? "Живой голосовой диалог"
                        : "Live Voice"
                    }
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#2563EB] hover:bg-[#2563EB]/12 transition-colors cursor-pointer shrink-0"
                  >
                    <AudioLines className="w-4 h-4" />
                  </button>
                )}

                <span
                  aria-hidden="true"
                  className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0"
                />

                {/* Minimal / Tez / Chuqur tahlil (Thinking) Mode Switcher */}
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#181C25] shrink-0">
                  <button
                    type="button"
                    onClick={() => selectReasoningMode("minimal")}
                    className={`h-7 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      reasoningMode === "minimal"
                        ? "bg-white dark:bg-[#252C3A] text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    Minimal
                  </button>
                  <button
                    type="button"
                    onClick={() => selectReasoningMode("fast")}
                    className={`h-7 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      reasoningMode === "fast"
                        ? "bg-white dark:bg-[#252C3A] text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {language === "uz" ? "Tez" : language === "ru" ? "Быстро" : "Fast"}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectReasoningMode("deep")}
                    title={language === "uz" ? "Chuqur tahlil va tekshirish rejimi" : "Deep Analysis & Verification"}
                    className={`inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      reasoningMode === "deep"
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span className="hidden sm:inline">
                      {language === "uz" ? "Chuqur tahlil" : language === "ru" ? "Глубокий" : "Thinking"}
                    </span>
                  </button>
                </div>

                {/* Web Search Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    if (!hasResearchAccess) {
                      onRequireUpgrade?.("plans");
                      return;
                    }
                    const next = !useSearch;
                    setUseSearch(next);
                    if (next) setUseMaps(false);
                  }}
                  title={t.webSearch}
                  className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    useSearch && hasResearchAccess
                      ? "bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t.webSearch}</span>
                </button>

                {/* Maps Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    if (!hasResearchAccess) {
                      onRequireUpgrade?.("plans");
                      return;
                    }
                    const next = !useMaps;
                    setUseMaps(next);
                    if (next) setUseSearch(false);
                  }}
                  title={t.mapsSearch}
                  className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    useMaps && hasResearchAccess
                      ? "bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{t.mapsSearch}</span>
                </button>

                {/* System Prompt Toggle */}
                <button
                  type="button"
                  onClick={() => setShowInstructions((v) => !v)}
                  title={t.instructions}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer shrink-0 ${
                    showInstructions || systemPrompt.trim()
                      ? "bg-[#2563EB]/12 text-[#2563EB] dark:text-[#60A5FA]"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Send / Stop Button */}
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{t.stop}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={!input.trim() && attachments.length === 0}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  aria-label={t.send}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
