import heroBackdropDark from "./assets/images/aerox_backdrop_dark_1798361040315.jpg";
import heroBackdropLight from "./assets/images/aerox_backdrop_light_1798361040952.jpg";

export type AppLanguage = "uz" | "en" | "ru";

export type StudioView =
  | "chat"
  | "design"
  | "code"
  | "vision"
  | "voice"
  | "writer"
  | "research"
  | "data"
  | "planner"
  | "study"
  | "lab";

export type AeroXModelId =
  | "gemini-helium"
  | "gemini-4-hydrogen"
  | "gemini-3.5-flash-lite";

export type ThinkingLevel = "minimal" | "low" | "medium" | "high";

export type ReasoningMode = "minimal" | "fast" | "deep";

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  data: string; // base64 without prefix
  kind: "image" | "audio" | "document" | "video" | "text";
  previewUrl?: string;
  textContent?: string;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface GroundedPlace {
  name?: string;
  url: string;
  snippets?: string[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  thought?: string;
  attachments?: Array<{
    name: string;
    mimeType: string;
    kind: Attachment["kind"];
    previewUrl?: string;
  }>;
  sources?: GroundedSource[];
  places?: GroundedPlace[];
  model?: AeroXModelId;
  mode?: ReasoningMode;
  createdAt: number;
  isError?: boolean;
  isOffline?: boolean;
  interrupted?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
  pinned?: boolean;
  projectId?: string;
}

export interface ModelOption {
  id: AeroXModelId;
  label: string;
  shortLabel: string;
  desc: Record<AppLanguage, string>;
  supportsMinimal: boolean;
}

export const AEROX_MODELS: ModelOption[] = [
  {
    id: "gemini-helium",
    label: "AeroX Standart",
    shortLabel: "Standart",
    desc: {
      uz: "Tez, aqlli va universal kundalik AI",
      en: "Fast, capable, balanced flagship AI",
      ru: "Быстрый и универсальный основной ИИ",
    },
    supportsMinimal: false,
  },
  {
    id: "gemini-4-hydrogen",
    label: "AeroX Kuchli",
    shortLabel: "Kuchli",
    desc: {
      uz: "Murakkab tahlil, kod va chuqur mantiq",
      en: "Deep reasoning, math, and architecture",
      ru: "Глубокое мышление, код и сложный анализ",
    },
    supportsMinimal: false,
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "AeroX Tez",
    shortLabel: "Tez",
    desc: {
      uz: "Bir zumda qisqa va aniq javoblar",
      en: "Instant answers with lowest latency",
      ru: "Мгновенные ответы с минимальной задержкой",
    },
    supportsMinimal: true,
  },
];

export const HERO_BACKDROP_DARK = heroBackdropDark;
export const HERO_BACKDROP_LIGHT = heroBackdropLight;
