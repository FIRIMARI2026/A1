import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, Volume2, X } from "lucide-react";
import type { AppLanguage } from "../types";
import { blobToBase64 } from "../lib/files";
import { readJsonSafe } from "../lib/api";

interface LiveVoiceModalProps {
  open: boolean;
  language: AppLanguage;
  personaPrompt?: string;
  userMemory?: string;
  onClose: () => void;
  onTurnComplete?: (userText: string, aiText: string) => void;
}

type VoicePhase = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

export function LiveVoiceModal({
  open,
  language,
  personaPrompt,
  userMemory,
  onClose,
  onTurnComplete,
}: LiveVoiceModalProps) {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const historyRef = useRef<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const closedRef = useRef(false);

  const cleanup = () => {
    closedRef.current = true;
    try {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    } catch {
      // ignore
    }
    try {
      audioRef.current?.pause();
    } catch {
      // ignore
    }
    setPhase("idle");
  };

  useEffect(() => {
    if (open) {
      closedRef.current = false;
      setError(null);
      setTranscript("");
      setReply("");
    } else {
      cleanup();
    }
    return () => {
      cleanup();
    };
  }, [open]);

  if (!open) return null;

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  };

  const handleStopSpeaking = () => {
    audioRef.current?.pause();
    setPhase("idle");
  };

  const startListening = async () => {
    setError(null);
    audioRef.current?.pause();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (closedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (closedRef.current) return;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size < 400) {
          setPhase("idle");
          return;
        }
        await processAudio(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setPhase("listening");
    } catch {
      setError(
        language === "uz"
          ? "Mikrofonga ruxsat berilmadi."
          : language === "ru"
          ? "Нет доступа к микрофону."
          : "Microphone access denied."
      );
      setPhase("idle");
    }
  };

  const processAudio = async (blob: Blob) => {
    setPhase("transcribing");
    try {
      const base64 = await blobToBase64(blob);
      const trResp = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: base64, mimeType: blob.type || "audio/webm" }),
      });
      const trData = await readJsonSafe<{ text?: string; error?: string }>(trResp);
      if (!trResp.ok || !trData.text?.trim()) {
        throw new Error(trData.error || "Ovozni tanib bo'lmadi.");
      }
      const userText = trData.text.trim();
      setTranscript(userText);
      if (closedRef.current) return;

      setPhase("thinking");
      setReply("");
      const chatResp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          history: historyRef.current.slice(-8),
          model: "gemini-3.5-flash-lite",
          thinkingLevel: "minimal",
          language,
          personaPrompt: [
            personaPrompt || "",
            "This is a live spoken voice conversation. Keep answers concise, natural, friendly, and easy to hear aloud (no markdown tables or long code blocks).",
          ]
            .filter(Boolean)
            .join(" "),
          userMemory,
        }),
      });
      if (!chatResp.ok || !chatResp.body) {
        throw new Error("Javob olib bo'lmadi.");
      }
      const reader = chatResp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let aiText = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const blocks = buf.split("\n\n");
        buf = blocks.pop() || "";
        for (const blk of blocks) {
          const line = blk.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          try {
            const evt = JSON.parse(line.slice(5).trim());
            if (evt.type === "delta" && evt.text) {
              aiText += evt.text;
              setReply(aiText);
            }
          } catch {
            // ignore
          }
        }
      }
      if (!aiText.trim() || closedRef.current) {
        setPhase("idle");
        return;
      }

      historyRef.current = [
        ...historyRef.current.slice(-8),
        { role: "user", text: userText },
        { role: "assistant", text: aiText },
      ];
      onTurnComplete?.(userText, aiText);

      setPhase("speaking");
      const ttsResp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          text: aiText.replace(/[#*_`$\\]/g, " ").slice(0, 1200),
          voice: "Kore",
          style: "Natural, warm, conversational assistant",
        }),
      });
      const ttsData = await readJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>(ttsResp);
      if (!ttsResp.ok || !ttsData.audioBase64 || closedRef.current) {
        setPhase("idle");
        return;
      }
      const audio = new Audio(`data:${ttsData.mimeType || "audio/wav"};base64,${ttsData.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => {
        if (!closedRef.current) setPhase("idle");
      };
      audio.onerror = () => {
        if (!closedRef.current) setPhase("idle");
      };
      await audio.play();
    } catch (err) {
      if (!closedRef.current) {
        setError(err instanceof Error ? err.message : "Ovozli suhbatda xatolik.");
        setPhase("idle");
      }
    }
  };

  const statusText: Record<VoicePhase, string> = {
    idle:
      language === "uz"
        ? "Gapirish uchun mikrofonni bosing"
        : language === "ru"
        ? "Нажмите на микрофон, чтобы говорить"
        : "Tap the mic to speak",
    listening:
      language === "uz"
        ? "Eshitmoqdaman... Tugatish uchun bosing"
        : language === "ru"
        ? "Слушаю... Нажмите, чтобы остановить"
        : "Listening... Tap to finish",
    transcribing:
      language === "uz" ? "Ovoz tahlil qilinmoqda..." : language === "ru" ? "Распознаю речь..." : "Transcribing...",
    thinking:
      language === "uz" ? "AeroX javob tayyorlamoqda..." : language === "ru" ? "AeroX думает..." : "AeroX is thinking...",
    speaking:
      language === "uz" ? "AeroX gapirmoqda..." : language === "ru" ? "AeroX говорит..." : "AeroX is speaking...",
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B0D11]/90 backdrop-blur-md p-4">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-[#11151E] p-6 text-center shadow-2xl">
        <button
          type="button"
          onClick={() => {
            cleanup();
            onClose();
          }}
          className="absolute top-4 right-4 w-9 h-9 inline-flex items-center justify-center rounded-full bg-slate-800/80 text-slate-300 hover:bg-slate-700 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="font-display text-lg font-semibold text-white">
          {language === "uz"
            ? "Jonli ovozli suhbat"
            : language === "ru"
            ? "Живой голосовой диалог"
            : "Live Voice Conversation"}
        </h3>
        <p className="text-xs text-slate-400 mt-1">{statusText[phase]}</p>

        {/* Animated Voice Orb */}
        <div className="my-8 flex items-center justify-center">
          <button
            type="button"
            onClick={() => {
              if (phase === "listening") stopRecording();
              else if (phase === "speaking") handleStopSpeaking();
              else if (phase === "idle") void startListening();
            }}
            disabled={phase === "transcribing" || phase === "thinking"}
            className={`relative w-32 h-32 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:cursor-wait ${
              phase === "listening"
                ? "bg-red-500 shadow-[0_0_50px_rgba(239,68,68,0.45)] scale-105"
                : phase === "speaking"
                ? "bg-emerald-500 shadow-[0_0_50px_rgba(16,185,129,0.45)] animate-pulse"
                : phase === "thinking" || phase === "transcribing"
                ? "bg-[#2563EB]/80 shadow-[0_0_40px_rgba(37,99,235,0.4)]"
                : "bg-gradient-to-br from-[#2563EB] to-[#3B82F6] shadow-[0_0_35px_rgba(37,99,235,0.35)] hover:scale-105"
            }`}
          >
            {phase === "listening" ? (
              <Square className="w-10 h-10 text-white fill-current" />
            ) : phase === "speaking" ? (
              <Volume2 className="w-11 h-11 text-white" />
            ) : phase === "transcribing" || phase === "thinking" ? (
              <Loader2 className="w-10 h-10 text-white animate-spin" />
            ) : (
              <Mic className="w-11 h-11 text-white" />
            )}
          </button>
        </div>

        <div className="space-y-2.5 text-left max-h-40 overflow-y-auto px-1">
          {transcript && (
            <div className="rounded-xl bg-slate-800/70 px-3.5 py-2 text-xs text-slate-200">
              <span className="text-[10px] font-semibold text-blue-400 block mb-0.5">Siz</span>
              {transcript}
            </div>
          )}
          {reply && (
            <div className="rounded-xl bg-blue-600/15 border border-blue-500/25 px-3.5 py-2 text-xs text-slate-100 leading-relaxed">
              <span className="text-[10px] font-semibold text-emerald-400 block mb-0.5">AeroX</span>
              {reply}
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{error}</p>
        )}
      </div>
    </div>
  );
}
