import { useRef, useState, type ChangeEvent } from "react";
import {
  Check,
  Copy,
  Download,
  FileAudio,
  Loader2,
  Mic,
  Plus,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import type { AppLanguage } from "../types";
import { UI_COPY } from "../i18n";
import { blobToBase64, downloadBase64File } from "../lib/files";

interface VoiceStudioProps {
  language: AppLanguage;
}

interface DialogueLine {
  speaker: string;
  text: string;
  style: string;
}

const VOICES = [
  { id: "Kore", label: "Kore (Yumshoq / Ayol)" },
  { id: "Puck", label: "Puck (Jonli / Erkak)" },
  { id: "Charon", label: "Charon (Vazmin / Erkak)" },
  { id: "Fenrir", label: "Fenrir (Chuqur / Erkak)" },
  { id: "Zephyr", label: "Zephyr (Yorqin / Ayol)" },
];

export function VoiceStudio({ language }: VoiceStudioProps) {
  const t = UI_COPY[language];
  const [tab, setTab] = useState<"tts" | "podcast" | "transcribe">("tts");

  // Single TTS state
  const [ttsText, setTtsText] = useState("");
  const [voice, setVoice] = useState("Kore");
  const [style, setStyle] = useState("Clear, warm, natural narrator");
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState("audio/wav");

  // Podcast state
  const [topic, setTopic] = useState("");
  const [speakerA, setSpeakerA] = useState("Aziz");
  const [speakerB, setSpeakerB] = useState("Madina");
  const [voiceA, setVoiceA] = useState("Puck");
  const [voiceB, setVoiceB] = useState("Kore");
  const [dialogue, setDialogue] = useState<DialogueLine[]>([
    {
      speaker: "Aziz",
      text: "Assalomu alaykum! Bugun AeroX haqida suhbatlashamiz.",
      style: "Warm, energetic host",
    },
    {
      speaker: "Madina",
      text: "Salom! |ha| bu juda qiziq mavzu, boshladik!",
      style: "Curious, friendly co-host",
    },
  ]);
  const [podcastAudio, setPodcastAudio] = useState<string | null>(null);
  const [isWritingScript, setIsWritingScript] = useState(false);

  // Transcribe state
  const [transcript, setTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordedFileName, setRecordedFileName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateTts = async () => {
    if (!ttsText.trim() || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          text: ttsText,
          voice,
          style,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Ovoz yaratishda xatolik.");
      setAudioBase64(data.audioBase64);
      setAudioMime(data.mimeType || "audio/wav");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setIsLoading(false);
    }
  };

  const generatePodcastScript = async () => {
    if (!topic.trim() || isWritingScript) return;
    setError(null);
    setIsWritingScript(true);
    try {
      const resp = await fetch("/api/podcast-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, speakerA, speakerB, language }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Ssenariy yozishda xatolik.");
      if (Array.isArray(data.dialogue) && data.dialogue.length > 0) {
        setDialogue(data.dialogue);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setIsWritingScript(false);
    }
  };

  const generatePodcastAudio = async () => {
    if (dialogue.length === 0 || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "podcast",
          dialogue,
          speakers: [
            { name: speakerA, voice: voiceA },
            { name: speakerB, voice: voiceB },
          ],
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Podcast yaratishda xatolik.");
      setPodcastAudio(data.audioBase64);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setIsLoading(false);
    }
  };

  const transcribeBlob = async (blob: Blob, label: string) => {
    setError(null);
    setIsLoading(true);
    setRecordedFileName(label);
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
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Matnga aylantirishda xatolik.");
      setTranscript(data.text || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 300) {
          void transcribeBlob(blob, "mikrofon-yozuvi.webm");
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError("Mikrofonga ruxsat berilmadi.");
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void transcribeBlob(file, file.name);
    e.target.value = "";
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            {t.voiceTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.voiceSubtitle}
          </p>
        </div>

        {/* Tab Bar */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12151C] border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab("tts");
              setError(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              tab === "tts"
                ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {t.ttsTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("podcast");
              setError(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              tab === "podcast"
                ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {t.podcastTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("transcribe");
              setError(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              tab === "transcribe"
                ? "bg-white dark:bg-[#1E2430] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {t.transcribeTab}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* TAB 1: Single Speaker TTS */}
        {tab === "tts" && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Ovoz
                </label>
                <select
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  {VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Ohang / Uslub
                </label>
                <input
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <textarea
              value={ttsText}
              onChange={(e) => setTtsText(e.target.value)}
              rows={5}
              placeholder="Ovozga aylantirish uchun matn kiriting..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
            />

            <button
              type="button"
              onClick={() => void generateTts()}
              disabled={isLoading || !ttsText.trim()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>{t.generateAudio}</span>
            </button>

            {audioBase64 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
                <audio
                  controls
                  src={`data:${audioMime};base64,${audioBase64}`}
                  className="flex-1 w-full"
                />
                <button
                  type="button"
                  onClick={() =>
                    downloadBase64File("aerox-voice.wav", audioBase64, audioMime)
                  }
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#2563EB] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadWav}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Dual Speaker Podcast */}
        {tab === "podcast" && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Podcast mavzusi (masalan: Sun'iy intellekt kelajagi)..."
                className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => void generatePodcastScript()}
                disabled={isWritingScript || !topic.trim()}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isWritingScript ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5 text-[#2563EB]" />
                )}
                <span>{t.generateScript}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <input
                value={speakerA}
                onChange={(e) => setSpeakerA(e.target.value)}
                placeholder="Boshlovchi 1"
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-xs"
              />
              <select
                value={voiceA}
                onChange={(e) => setVoiceA(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-2 text-xs"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id}
                  </option>
                ))}
              </select>
              <input
                value={speakerB}
                onChange={(e) => setSpeakerB(e.target.value)}
                placeholder="Boshlovchi 2"
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-3 text-xs"
              />
              <select
                value={voiceB}
                onChange={(e) => setVoiceB(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-2 text-xs"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {dialogue.map((line, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#181C25] p-2.5"
                >
                  <select
                    value={line.speaker}
                    onChange={(e) =>
                      setDialogue((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, speaker: e.target.value } : d
                        )
                      )
                    }
                    className="h-8 rounded-lg bg-white dark:bg-[#12151C] border border-slate-200 dark:border-slate-700 px-2 text-xs font-medium shrink-0"
                  >
                    <option value={speakerA}>{speakerA}</option>
                    <option value={speakerB}>{speakerB}</option>
                  </select>
                  <textarea
                    rows={2}
                    value={line.text}
                    onChange={(e) =>
                      setDialogue((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, text: e.target.value } : d
                        )
                      )
                    }
                    className="flex-1 bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none resize-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDialogue((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  setDialogue((prev) => [
                    ...prev,
                    {
                      speaker: prev.length % 2 === 0 ? speakerA : speakerB,
                      text: "",
                      style: "Natural, expressive",
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#2563EB] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Satr qo'shish</span>
              </button>

              <button
                type="button"
                onClick={() => void generatePodcastAudio()}
                disabled={isLoading || dialogue.length === 0}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span>{t.generateAudio}</span>
              </button>
            </div>

            {podcastAudio && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
                <audio
                  controls
                  src={`data:audio/wav;base64,${podcastAudio}`}
                  className="flex-1 w-full"
                />
                <button
                  type="button"
                  onClick={() =>
                    downloadBase64File("aerox-podcast.wav", podcastAudio, "audio/wav")
                  }
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-[#2563EB] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadWav}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Audio Transcription */}
        {tab === "transcribe" && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void toggleRecording()}
                disabled={isLoading}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  isRecording
                    ? "bg-red-600 text-white"
                    : "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                }`}
              >
                {isRecording ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                <span>{isRecording ? t.stopRecording : t.recordVoice}</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={handleFileUpload}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <FileAudio className="w-4 h-4 text-[#2563EB]" />
                <span>Audio yuklash</span>
              </button>

              {recordedFileName && (
                <span className="text-xs text-slate-500 font-mono truncate max-w-[200px]">
                  {recordedFileName}
                </span>
              )}
            </div>

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>{t.transcribing}</span>
              </div>
            )}

            <div className="relative">
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={7}
                placeholder="Natija shu yerda paydo bo'ladi..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#181C25] px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              {transcript && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(transcript);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                  className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#12151C] border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t.copied : t.copy}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
