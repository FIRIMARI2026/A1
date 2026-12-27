import { useState } from "react";
import { Loader2, ShieldCheck, Smartphone, Zap, Clock } from "lucide-react";
import {
  HERO_BACKDROP_DARK,
  HERO_BACKDROP_LIGHT,
  type AppLanguage,
} from "../types";
import { AeroXLogo } from "./AeroXLogo";

interface AuthGateProps {
  language: AppLanguage;
  isDark: boolean;
  onLanguageChange: (lang: AppLanguage) => void;
  onSignIn: () => Promise<void>;
  error: string | null;
}

const COPY = {
  uz: {
    title: "AeroX — Kuchli va tezkor sun'iy intellekt",
    subtitle:
      "Suhbatlar, kod, hujjatlar, ovoz va barcha ma'lumotlaringizni telefon hamda kompyuterda saqlash uchun Google akkauntingiz bilan kiring.",
    cta: "Google akkaunt bilan kirish",
    loading: "Ulanmoqda...",
    note: "Barcha studiyalar va suhbatlar cheksiz va bepul",
    items: [
      { icon: Zap, label: "Tezkor javoblar" },
      { icon: Clock, label: "Cheksiz suhbat va vaqt" },
      { icon: Smartphone, label: "Telefon va kompyuterda bir xil" },
      { icon: ShieldCheck, label: "Bulutda xavfsiz saqlash" },
    ],
  },
  en: {
    title: "AeroX — Fast, all-in-one AI workspace",
    subtitle:
      "Sign in with Google to save all your conversations and settings seamlessly across phone and desktop.",
    cta: "Continue with Google",
    loading: "Signing in...",
    note: "All studios and chats are unlimited and free",
    items: [
      { icon: Zap, label: "Fast responses" },
      { icon: Clock, label: "Unlimited time & chat" },
      { icon: Smartphone, label: "Seamless on phone & PC" },
      { icon: ShieldCheck, label: "Secure cloud sync" },
    ],
  },
  ru: {
    title: "AeroX — Мощный и быстрый ИИ",
    subtitle:
      "Войдите через Google-аккаунт, чтобы сохранять все чаты и настройки на телефоне и компьютере.",
    cta: "Войти через Google",
    loading: "Вход...",
    note: "Все студии и чаты безлимитны и бесплатны",
    items: [
      { icon: Zap, label: "Быстрые ответы" },
      { icon: Clock, label: "Безлимитное общение" },
      { icon: Smartphone, label: "Одинаково удобно везде" },
      { icon: ShieldCheck, label: "Облачное сохранение" },
    ],
  },
};

export function AuthGate({
  language,
  isDark,
  onLanguageChange,
  onSignIn,
  error,
}: AuthGateProps) {
  const [busy, setBusy] = useState(false);
  const c = COPY[language];

  const handleClick = async () => {
    setBusy(true);
    try {
      await onSignIn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-dvh w-full flex flex-col items-center justify-center p-4 sm:p-6 bg-[#F7F8FA] dark:bg-[#0B0D11] text-slate-900 dark:text-slate-100 overflow-hidden">
      <img
        src={isDark ? HERO_BACKDROP_DARK : HERO_BACKDROP_LIGHT}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-45 dark:opacity-35 pointer-events-none"
      />
      <div
        className={`absolute inset-0 pointer-events-none ${
          isDark
            ? "bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/75 to-[#0B0D11]/60"
            : "bg-gradient-to-t from-[#F7F8FA] via-[#F7F8FA]/80 to-[#F7F8FA]/60"
        }`}
      />

      {/* Language Toggle top-right */}
      <div className="absolute top-4 right-4 z-20 inline-flex items-center gap-0.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#12151C]/85 backdrop-blur-md">
        {(["uz", "en", "ru"] as AppLanguage[]).map((lng) => (
          <button
            key={lng}
            type="button"
            onClick={() => onLanguageChange(lng)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold uppercase cursor-pointer transition-colors ${
              language === lng
                ? "bg-[#2563EB] text-white"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {lng}
          </button>
        ))}
      </div>

      {/* Card */}
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#12151C]/95 backdrop-blur-md p-6 sm:p-8 shadow-xl shadow-black/5 dark:shadow-black/40">
        <div className="flex items-center gap-3 mb-6">
          <AeroXLogo size={38} />
          <div>
            <span className="font-display text-2xl font-bold tracking-tight block leading-none">
              AeroX
            </span>
          </div>
        </div>

        <h1
          className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight mb-2.5"
          style={{ textWrap: "balance" }}
        >
          {c.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
          {c.subtitle}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-6">
          {c.items.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <Icon className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>{label}</span>
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={busy}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 text-sm font-semibold transition-opacity cursor-pointer"
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.85-.07-1.68-.21-2.48H12v4.69h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.83Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.3v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l4 3.1c.94-2.83 3.58-4.94 6.7-4.94Z"
              />
            </svg>
          )}
          <span>{busy ? c.loading : c.cta}</span>
        </button>

        <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          {c.note}
        </p>
      </div>
    </div>
  );
}
