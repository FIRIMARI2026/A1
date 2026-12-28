import type { AppLanguage, StudioView } from "../types";

export type PlanId = "free" | "pro" | "ultra";

export const OWNER_EMAIL = "naconapalion@gmail.com";

// Exact user pricing: 10 tokens = 12,500 UZS (1 token = 1,250 UZS)
export const UZS_PER_TOKEN = 1250;

export function tokensToUzs(tokens: number): number {
  return Math.round(tokens * UZS_PER_TOKEN);
}

export function formatUzs(amount: number): string {
  return `${amount.toLocaleString("uz-UZ")} UZS`;
}

export const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  pro: 1,
  ultra: 2,
};

export const STUDIO_REQUIRED_PLAN: Record<StudioView, PlanId> = {
  chat: "free",
  design: "free",
  writer: "free",
  planner: "free",
  code: "free",
  vision: "free",
  voice: "free",
  data: "free",
  study: "free",
  research: "free",
  lab: "free",
};

export const STUDIO_TOKEN_COST: Record<StudioView, number> = {
  chat: 0,
  design: 0,
  writer: 0,
  planner: 0,
  study: 0,
  vision: 0,
  data: 0,
  code: 0,
  voice: 0,
  lab: 0,
  research: 0,
};

export const PLAN_TOKEN_COST: Record<PlanId, number> = {
  free: 0,
  pro: 0,
  ultra: 0,
};

export const TOKEN_PACKS = [
  { tokens: 10, uzs: 12500, label: "Boshlang'ich" },
  { tokens: 50, uzs: 62500, label: "Standart" },
  { tokens: 100, uzs: 125000, label: "Ommabop" },
  { tokens: 250, uzs: 312500, label: "Katta" },
  { tokens: 500, uzs: 625000, label: "Biznes" },
  { tokens: 1000, uzs: 1250000, label: "Ultra" },
];

export function hasStudioAccess(
  _studio: StudioView,
  _userPlan: PlanId,
  _unlockedFeatures: string[]
): boolean {
  return true;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tokenCost: number;
  dailyLimitSeconds: number;
  weeklyLimitSeconds: number;
  badge: Record<AppLanguage, string>;
  tagline: Record<AppLanguage, string>;
  features: Record<AppLanguage, string[]>;
}

export const PLAN_DEFINITIONS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    tokenCost: 0,
    dailyLimitSeconds: Number.POSITIVE_INFINITY,
    weeklyLimitSeconds: Number.POSITIVE_INFINITY,
    badge: {
      uz: "To'liq bepul",
      en: "100% free",
      ru: "Бесплатно",
    },
    tagline: {
      uz: "Barcha studiyalar va imkoniyatlar cheksiz va bepul",
      en: "All studios and features unlocked for free",
      ru: "Все студии и функции открыты бесплатно",
    },
    features: {
      uz: [
        "Kuniga 1 soat · haftasiga 7 soat",
        "Tezkor Suhbat (AeroX Tez / Standart)",
        "Yozish va ko'p tilli tarjimon",
        "Reja va vazifalar (AI Roadmap)",
        "Google akkauntda bulutli saqlash",
      ],
      en: [
        "1 hour/day · 7 hours/week",
        "Fast Chat (AeroX Fast / Standard)",
        "Writer & multilingual translator",
        "Goal & Task Planner (AI Roadmap)",
        "Cloud history sync with Google",
      ],
      ru: [
        "1 час/день · 7 часов/неделю",
        "Быстрый чат (AeroX Fast / Standard)",
        "Текст и многоязычный переводчик",
        "Планировщик целей и задач",
        "Облачное сохранение в Google",
      ],
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    tokenCost: 120,
    dailyLimitSeconds: 5 * 3600,
    weeklyLimitSeconds: 35 * 3600,
    badge: {
      uz: "Eng ommabop",
      en: "Most popular",
      ru: "Популярный",
    },
    tagline: {
      uz: "Ish, o'qish, kod va biznes tahlil uchun",
      en: "For coding, documents, voice, and data",
      ru: "Для кода, файлов, голоса и аналитики",
    },
    features: {
      uz: [
        "Kuniga 5 soat · haftasiga 35 soat",
        "Kod studiyasi (jonli ko'rish oynasi)",
        "Hujjat va rasm tahlili (OCR, JSON)",
        "Ovoz studiyasi (TTS, Podcast, Audio)",
        "Ma'lumotlar va grafiklar (CSV / KPI)",
        "Ta'lim va test (Quiz + Flashcard)",
      ],
      en: [
        "5 hours/day · 35 hours/week",
        "Code Studio with live preview",
        "Vision & Docs (OCR, JSON extraction)",
        "Voice Studio (TTS, Podcast, Transcribe)",
        "Data Analytics & interactive charts",
        "Study Studio (Quizzes & Flashcards)",
      ],
      ru: [
        "5 часов/день · 35 часов/неделю",
        "Код-студия с живым просмотром",
        "Файлы и фото (OCR, извлечение JSON)",
        "Голос-студия (TTS, подкасты, аудио)",
        "Аналитика данных и графики",
        "Учёба и тесты (квизы и карточки)",
      ],
    },
  },
  ultra: {
    id: "ultra",
    name: "Ultra",
    tokenCost: 320,
    dailyLimitSeconds: Number.POSITIVE_INFINITY,
    weeklyLimitSeconds: Number.POSITIVE_INFINITY,
    badge: {
      uz: "Maksimal quvvat",
      en: "Maximum power",
      ru: "Максимум",
    },
    tagline: {
      uz: "Cheksiz vaqt, chuqur tadqiqot va laboratoriya",
      en: "Unlimited time, deep research & idea lab",
      ru: "Безлимит, глубокий поиск и лаборатория",
    },
    features: {
      uz: [
        "Cheksiz kunlik va haftalik vaqt",
        "Pro dagi barcha studiyalar ichida",
        "Jonli veb va Google Maps tadqiqot",
        "G'oya va Prompt laboratoriyasi",
        "AeroX Kuchli (chuqur mantiq rejimi)",
        "Barcha ekspert AI rollari",
      ],
      en: [
        "Unlimited daily & weekly usage",
        "Everything included in Pro",
        "Deep Live Web & Maps Research",
        "Prompt & Venture Idea Lab",
        "AeroX Pro deep reasoning priority",
        "All specialist AI expert personas",
      ],
      ru: [
        "Безлимитное время без ограничений",
        "Всё, что входит в Pro",
        "Глубокий веб-поиск и Google Карты",
        "Лаборатория промптов и бизнес-идей",
        "Приоритет глубокого мышления AeroX",
        "Все экспертные роли ИИ",
      ],
    },
  },
};

export function getTodayKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getWeekKey(date = new Date()): string {
  const temp = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function formatUsageTime(seconds: number, lang: AppLanguage): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (lang === "en") {
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m`;
    return `${secs}s`;
  }
  if (lang === "ru") {
    if (hrs > 0) return `${hrs}ч ${mins}м`;
    if (mins > 0) return `${mins}м`;
    return `${secs}с`;
  }
  if (hrs > 0) return `${hrs}s ${mins}daq`;
  if (mins > 0) return `${mins}daq`;
  return `${secs}son`;
}

export function formatLimitLabel(seconds: number, lang: AppLanguage): string {
  if (!Number.isFinite(seconds)) {
    return lang === "en" ? "Unlimited" : lang === "ru" ? "Безлимит" : "Cheksiz";
  }
  const hrs = Math.round(seconds / 3600);
  if (lang === "en") return `${hrs}h`;
  if (lang === "ru") return `${hrs}ч`;
  return `${hrs} soat`;
}
