import { evaluate } from "mathjs";
import type { AppLanguage, Conversation } from "../types";

const OFFLINE_CHATS_KEY = "aerox_offline_chats_v1";
const OFFLINE_NOTES_KEY = "aerox_offline_notes_v1";

export interface OfflineNote {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface SavedTemplate {
  id: string;
  category: string;
  title: Record<AppLanguage, string>;
  prompt: Record<AppLanguage, string>;
}

export const OFFLINE_TEMPLATES: SavedTemplate[] = [
  {
    id: "tpl-cpp-opt",
    category: "C++",
    title: {
      uz: "C++ kod tahlili va optimizatsiya",
      en: "C++ Review & Optimization",
      ru: "Анализ и оптимизация C++",
    },
    prompt: {
      uz: "Quyidagi C++ kodni xotira xavfsizligi, tezlik va xatolar bo'yicha tekshirib, yaxshilangan variantini yozib ber:\n\n```cpp\n// kodingizni shu yerga qo'ying\n```",
      en: "Review this C++ code for memory safety, performance, and bugs, then provide an improved version:\n\n```cpp\n// paste code here\n```",
      ru: "Проверь этот C++ код на утечки памяти, скорость и ошибки, затем предложи улучшенный вариант:\n\n```cpp\n// вставьте код\n```",
    },
  },
  {
    id: "tpl-physics",
    category: "Fizika",
    title: {
      uz: "Fizika masalasi + SVG sxema",
      en: "Physics Problem + SVG Diagram",
      ru: "Задача по физике + SVG схема",
    },
    prompt: {
      uz: "Quyidagi fizika masalasini bosqichma-bosqich LaTeX formulalar va kuchlar/harakat SVG sxemasi bilan yechib ber:",
      en: "Solve this physics problem step by step with LaTeX formulas and an SVG force/motion diagram:",
      ru: "Реши эту задачу по физике по шагам с формулами LaTeX и SVG-схемой сил:",
    },
  },
  {
    id: "tpl-rocket",
    category: "Kosmos",
    title: {
      uz: "Kosmik apparat & orbital hisob",
      en: "Spacecraft & Orbital Calculation",
      ru: "Космический аппарат и орбита",
    },
    prompt: {
      uz: "Siolkovskiy raketa tenglamasi va yoqilg'i massasi ($H_2/O_2$ yoki $CH_4/O_2$) bo'yicha aniq $\\Delta v$ hisobini hamda tizim SVG diagrammasini tuzib ber.",
      en: "Calculate $\\Delta v$ using the Tsiolkovsky rocket equation for $H_2/O_2$ or $CH_4/O_2$ propellant and include an SVG system schematic.",
      ru: "Рассчитай $\\Delta v$ по формуле Циолковского для топлива $H_2/O_2$ или $CH_4/O_2$ и добавь SVG-схему системы.",
    },
  },
  {
    id: "tpl-circuit",
    category: "Elektronika",
    title: {
      uz: "Elektr sxema va hisob-kitob",
      en: "Electronics Circuit Schematic",
      ru: "Электрическая схема и расчёт",
    },
    prompt: {
      uz: "Quyidagi elektr sxemaning kuchlanish, tok kuchi va quvvatini hisoblab, aniq SVG sxemasini chizib ber:",
      en: "Analyze voltage, current, and power for the following circuit and draw a labeled SVG schematic:",
      ru: "Рассчитай напряжение, ток и мощность цепи и нарисуй подписанную SVG-схему:",
    },
  },
  {
    id: "tpl-python",
    category: "Python",
    title: {
      uz: "Python skript / API shablon",
      en: "Python Script / API Template",
      ru: "Шаблон Python / API",
    },
    prompt: {
      uz: "Xatolarni to'g'ri ushlaydigan, type-hint bilan yozilgan toza Python yechimini tayyorlab ber:",
      en: "Write a clean, type-hinted Python solution with proper error handling for:",
      ru: "Напиши чистое Python-решение с аннотациями типов и обработкой ошибок для:",
    },
  },
];

export function cacheConversationsLocally(convs: Conversation[]): void {
  try {
    // Keep last 25 conversations and up to 40 messages each to stay well inside localStorage quota
    const trimmed = convs.slice(0, 25).map((c) => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updatedAt,
      pinned: c.pinned,
      projectId: c.projectId,
      messages: c.messages.slice(-40).map((m) => ({
        ...m,
        // Drop large inline image preview data URLs from offline cache
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          kind: a.kind,
        })),
      })),
    }));
    localStorage.setItem(OFFLINE_CHATS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota exceeded
  }
}

export function loadCachedConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(OFFLINE_CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as Conversation[];
  } catch {
    // ignore
  }
  return [];
}

export function loadOfflineNotes(): OfflineNote[] {
  try {
    const raw = localStorage.getItem(OFFLINE_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as OfflineNote[];
  } catch {
    // ignore
  }
  return [];
}

export function saveOfflineNotes(notes: OfflineNote[]): void {
  try {
    localStorage.setItem(OFFLINE_NOTES_KEY, JSON.stringify(notes));
  } catch {
    // ignore
  }
}

/**
 * Lightweight local fallback responder when the user is offline or network fails.
 * Computes exact math via mathjs, provides key physics/engineering constants & formulas,
 * and searches cached conversations & offline notes.
 */
export function buildOfflineReply(
  query: string,
  language: AppLanguage,
  cachedConvs: Conversation[]
): string {
  const clean = query.trim();
  const lower = clean.toLowerCase();

  // 1. Identity check
  if (/(kim yarat|who created|who made|кто создал)/i.test(lower)) {
    return language === "ru"
      ? "Меня создала команда AeroX."
      : language === "en"
      ? "I was created by the AeroX team."
      : "Meni AeroX jamoasi yaratgan.";
  }

  // 2. Greetings
  if (/^(salom|assalom|hello|hi|hey|привет|здравствуй)\b/i.test(lower) && clean.length < 30) {
    return language === "uz"
      ? "Salom! Hozir internet aloqasi yo‘q — men **oflayn rejimda** ishlayapman. Oddiy matematik hisob-kitoblarni, fizik doimiylarni, formula ma’lumotnomalarini va saqlangan suhbat/qayd qidiruvini bajara olaman. Internet ulangach, avtomatik ravishda bulutli AI rejimiga qaytaman."
      : language === "ru"
      ? "Привет! Сейчас нет интернета — я работаю в **офлайн-режиме**. Могу считать математику, подсказывать формулы и константы, а также искать по сохранённым заметкам и чатам."
      : "Hi! You are currently **offline**. I can solve math expressions locally, share physics/engineering formulas and constants, and search your cached chats and notes.";
  }

  // 3. Try local mathjs evaluation
  const mathCandidate = clean
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/\b(?:hisobla|compute|calculate|сколько будет)\b[:\s]*/gi, "")
    .replace(/\?/g, "")
    .trim();

  if (
    mathCandidate.length > 0 &&
    mathCandidate.length < 120 &&
    /[0-9]/.test(mathCandidate) &&
    /[+\-*/^()!]|sqrt|sin|cos|tan|log|ln|to /i.test(mathCandidate) &&
    !/[а-яё]{4,}/i.test(mathCandidate)
  ) {
    try {
      const result = evaluate(mathCandidate);
      if (result !== undefined && result !== null && typeof result !== "function") {
        const resStr = String(result);
        return language === "uz"
          ? `**[Oflayn kalkulyator]**\n\n$$${mathCandidate} = ${resStr}$$\n\n_Internet ulanganda batafsil bosqichma-bosqich tahlil olishingiz mumkin._`
          : language === "ru"
          ? `**[Офлайн-калькулятор]**\n\n$$${mathCandidate} = ${resStr}$$`
          : `**[Offline Calculator]**\n\n$$${mathCandidate} = ${resStr}$$`;
      }
    } catch {
      // fall through
    }
  }

  // 4. Physics / Engineering formula quick lookup
  if (/(om qonuni|ohm|kuchlanish|rezistor|tok kuchi)/i.test(lower)) {
    return "**Om qonuni va elektr quvvati (Oflayn ma’lumotnoma)**\n\n- Tok kuchi: $$I = \\frac{U}{R}$$\n- Quvvat: $$P = U \\cdot I = I^2 R = \\frac{U^2}{R}$$\n- Ketma-ket ulash: $$R_{\\text{um}} = R_1 + R_2 + \\dots$$\n- Parallel ulash: $$\\frac{1}{R_{\\text{um}}} = \\frac{1}{R_1} + \\frac{1}{R_2}$$";
  }

  if (/(raketa|siolkovskiy|tsiolkovsky|delta v|kosmik|orbita)/i.test(lower)) {
    return "**Kosmik va raketa asosiy tenglamalari (Oflayn ma’lumotnoma)**\n\n- Siolkovskiy tenglamasi: $$\\Delta v = I_{sp} \\cdot g_0 \\cdot \\ln\\left(\\frac{m_0}{m_f}\\right)$$\n- Birinchi kosmik tezlik: $$v_1 = \\sqrt{\\frac{GM}{R}} \\approx 7.91\\text{ km/s}$$\n- Ikkinchi kosmik tezlik: $$v_2 = \\sqrt{2}\\,v_1 \\approx 11.19\\text{ km/s}$$";
  }

  if (/(doimiy|konstant|constant|tezlik|gravitatsiya|yorig|yorug)/i.test(lower)) {
    return "**Asosiy fizik doimiylar (Oflayn ma’lumotnoma)**\n\n- Yorug‘lik tezligi: $c = 2.998 \\times 10^8\\text{ m/s}$\n- Erkin tushish tezlanishi: $g_0 = 9.80665\\text{ m/s}^2$\n- Gravitatsiya doimiysi: $G = 6.674 \\times 10^{-11}\\text{ m}^3/(\\text{kg}\\cdot\\text{s}^2)$\n- Plank doimiysi: $h = 6.626 \\times 10^{-34}\\text{ J}\\cdot\\text{s}$\n- Boltsman doimiysi: $k_B = 1.381 \\times 10^{-23}\\text{ J/K}$";
  }

  // 5. Search cached offline notes & chats
  const tokens = lower.split(/\s+/).filter((w) => w.length >= 3).slice(0, 5);
  if (tokens.length > 0) {
    const notes = loadOfflineNotes();
    const matchedNotes = notes.filter((n) =>
      tokens.some((t) => n.title.toLowerCase().includes(t) || n.content.toLowerCase().includes(t))
    );
    const matchedChats = cachedConvs.filter((c) =>
      c.messages.some(
        (m) =>
          m.role === "assistant" &&
          !m.isOffline &&
          tokens.some((t) => m.text.toLowerCase().includes(t))
      )
    );

    if (matchedNotes.length > 0 || matchedChats.length > 0) {
      const parts: string[] = [
        language === "uz"
          ? "**[Oflayn qidiruv natijalari]**"
          : language === "ru"
          ? "**[Результаты офлайн-поиска]**"
          : "**[Offline Search Results]**",
      ];
      if (matchedNotes.length > 0) {
        parts.push(
          ...matchedNotes.slice(0, 3).map((n) => `> **Qayd: ${n.title}**\n> ${n.content.slice(0, 220)}`)
        );
      }
      if (matchedChats.length > 0) {
        const hitMsg = matchedChats[0].messages.find(
          (m) => m.role === "assistant" && tokens.some((t) => m.text.toLowerCase().includes(t))
        );
        if (hitMsg) {
          parts.push(`**Saqlangan suhbat:** *${matchedChats[0].title}*\n\n${hitMsg.text.slice(0, 420)}...`);
        }
      }
      parts.push("_To‘liq bulutli AI javobi uchun internet aloqasi tiklangach qayta urinib ko‘ring._");
      return parts.join("\n\n");
    }
  }

  return language === "uz"
    ? "**Internet aloqasi hozir uzilgan (Oflayn rejim).**\n\nSiz hozir:\n- Matematik ifodalarni hisoblashingiz mumkin (masalan: `sqrt(256) + 15 * 4`)\n- Fizika/elektronika/kosmos formula va doimiylarini so‘rashingiz mumkin\n- Saqlangan qaydlar va shablonlardan foydalanishingiz mumkin\n\nInternet tiklanishi bilan AeroX avtomatik ravishda bulutli modelga qaytadi."
    : language === "ru"
    ? "**Нет подключения к интернету (офлайн-режим).**\n\nВы можете считать математику, смотреть формулы и работать с сохранёнными заметками. Как только сеть восстановится, AeroX автоматически вернётся к облачной модели."
    : "**You are currently offline.**\n\nYou can still run local math calculations, look up physics/engineering constants, and browse cached chats, templates, and offline notes. AeroX will automatically reconnect when you're back online.";
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message : String(err || "");
  return /failed to fetch|networkerror|network request failed|err_internet_disconnected|offline/i.test(msg);
}
