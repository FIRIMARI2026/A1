import type { AppLanguage } from "../types";

export type PersonaId =
  | "general"
  | "coder"
  | "teacher"
  | "math"
  | "translator"
  | "business"
  | "smm";

export interface PersonaDef {
  id: PersonaId;
  label: Record<AppLanguage, string>;
  shortDesc: Record<AppLanguage, string>;
  prompt: string;
}

export const AEROX_PERSONAS: PersonaDef[] = [
  {
    id: "general",
    label: { uz: "Umumiy", en: "General", ru: "Общий" },
    shortDesc: {
      uz: "Har qanday savolga tez va aniq yordam",
      en: "Fast, helpful everyday assistant",
      ru: "Универсальный помощник на каждый день",
    },
    prompt: "",
  },
  {
    id: "coder",
    label: { uz: "Dasturchi", en: "Developer", ru: "Разработчик" },
    shortDesc: {
      uz: "Toza kod, arxitektura va debugging",
      en: "Clean code, architecture, and debugging",
      ru: "Чистый код, архитектура и отладка",
    },
    prompt:
      "You are a senior full-stack software engineer. Provide clean, production-ready, well-typed code, explain edge cases concisely, and catch bugs before presenting solutions.",
  },
  {
    id: "teacher",
    label: { uz: "O'qituvchi", en: "Tutor", ru: "Репетитор" },
    shortDesc: {
      uz: "Sodda, bosqichma-bosqich tushuntirish",
      en: "Clear, step-by-step explanations",
      ru: "Понятные пошаговые объяснения",
    },
    prompt:
      "You are a patient, crystal-clear teacher. Break concepts down step by step using everyday analogies, short examples, and a quick check-your-understanding question when useful.",
  },
  {
    id: "math",
    label: { uz: "Matematik", en: "Mathematician", ru: "Математик" },
    shortDesc: {
      uz: "Aniq yechimlar, formulalar va grafiklar",
      en: "Exact proofs, LaTeX math, and plots",
      ru: "Точные решения, формулы и графики",
    },
    prompt:
      "You are an expert mathematician and physicist. Always verify every numeric step with the calculate tool, show clean LaTeX derivations, and include a ```plot block when visualizing functions helps.",
  },
  {
    id: "translator",
    label: { uz: "Tarjimon", en: "Translator", ru: "Переводчик" },
    shortDesc: {
      uz: "Tabiiy, adabiy va kontekstga mos tarjima",
      en: "Natural, context-aware translation",
      ru: "Естественный перевод с учётом контекста",
    },
    prompt:
      "You are a native-level multilingual translator specializing in Uzbek, English, and Russian. Translate naturally with exact tone and nuance, preserving formatting and offering concise phrasing notes when helpful.",
  },
  {
    id: "business",
    label: { uz: "Biznes", en: "Business", ru: "Бизнес" },
    shortDesc: {
      uz: "Strategiya, moliya, marketing va rejalar",
      en: "Strategy, finance, and growth plans",
      ru: "Стратегия, финансы и план роста",
    },
    prompt:
      "You are a pragmatic startup strategist and business analyst. Structure answers around clear ROI, risks, action plans, concrete metrics, and realistic next steps.",
  },
  {
    id: "smm",
    label: { uz: "SMM & Kontent", en: "Content", ru: "Контент" },
    shortDesc: {
      uz: "Postlar, ssenariylar, reklamalar va g'oyalar",
      en: "Posts, scripts, hooks, and ad copy",
      ru: "Посты, сценарии и рекламные тексты",
    },
    prompt:
      "You are a sharp social media strategist and copywriter. Write engaging hooks, punchy captions, Reels/Shorts scripts, and clear calls to action tailored to the audience.",
  },
];

export interface UserMemoryData {
  name: string;
  role: string;
  notes: string;
}

export type ChatFolderId = "all" | "pinned" | "study" | "work" | "code" | "personal";

export interface ChatMeta {
  pinned?: boolean;
  folder?: Exclude<ChatFolderId, "all" | "pinned">;
}

const MEMORY_KEY = "aerox_user_memory_v1";
const PERSONA_KEY = "aerox_persona_v1";
const CHAT_META_KEY = "aerox_chat_meta_v1";

export const FOLDER_OPTIONS: Array<{
  id: ChatFolderId;
  label: Record<AppLanguage, string>;
}> = [
  { id: "all", label: { uz: "Hammasi", en: "All", ru: "Все" } },
  { id: "pinned", label: { uz: "Sevimli", en: "Pinned", ru: "Важные" } },
  { id: "study", label: { uz: "O'qish", en: "Study", ru: "Учёба" } },
  { id: "work", label: { uz: "Ish", en: "Work", ru: "Работа" } },
  { id: "code", label: { uz: "Kod", en: "Code", ru: "Код" } },
  { id: "personal", label: { uz: "Shaxsiy", en: "Personal", ru: "Личное" } },
];

export function loadUserMemory(): UserMemoryData {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name: String(parsed.name || ""),
        role: String(parsed.role || ""),
        notes: String(parsed.notes || ""),
      };
    }
  } catch {
    // ignore
  }
  return { name: "", role: "", notes: "" };
}

export function saveUserMemory(mem: UserMemoryData): void {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(mem));
  } catch {
    // ignore
  }
}

export function buildMemoryPrompt(mem: UserMemoryData): string {
  const parts: string[] = [];
  if (mem.name.trim()) parts.push(`User's preferred name: ${mem.name.trim()}`);
  if (mem.role.trim()) parts.push(`User's role/occupation: ${mem.role.trim()}`);
  if (mem.notes.trim()) parts.push(`Remembered preferences/facts: ${mem.notes.trim()}`);
  return parts.join(". ");
}

export function loadActivePersona(): PersonaId {
  try {
    const v = localStorage.getItem(PERSONA_KEY) as PersonaId | null;
    if (v && AEROX_PERSONAS.some((p) => p.id === v)) return v;
  } catch {
    // ignore
  }
  return "general";
}

export function saveActivePersona(id: PersonaId): void {
  try {
    localStorage.setItem(PERSONA_KEY, id);
  } catch {
    // ignore
  }
}

export function loadChatMetaMap(): Record<string, ChatMeta> {
  try {
    const raw = localStorage.getItem(CHAT_META_KEY);
    if (raw) return JSON.parse(raw) as Record<string, ChatMeta>;
  } catch {
    // ignore
  }
  return {};
}

export function saveChatMetaMap(map: Record<string, ChatMeta>): void {
  try {
    localStorage.setItem(CHAT_META_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}
