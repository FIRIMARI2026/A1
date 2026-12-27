import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Clock,
  Coins,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import type { AppLanguage, StudioView } from "../types";
import { UI_COPY } from "../i18n";
import {
  formatUzs,
  formatUsageTime,
  hasStudioAccess,
  PLAN_DEFINITIONS,
  STUDIO_TOKEN_COST,
  TOKEN_PACKS,
  tokensToUzs,
  type PlanId,
} from "../lib/plans";

type PaymentProvider = "payme" | "click" | "stripe";

interface ProviderStatus {
  payme: boolean;
  click: boolean;
  stripe: boolean;
}

interface PlansModalProps {
  open: boolean;
  onClose: () => void;
  language: AppLanguage;
  userId: string;
  currentPlan: PlanId;
  userTokens: number;
  unlockedFeatures: string[];
  dailyUsedSeconds: number;
  weeklyUsedSeconds: number;
  limitReachedReason: "daily" | "weekly" | null;
  initialTab?: "plans" | "tokens";
  onUnlockPlanWithTokens: (plan: PlanId, cost: number) => Promise<void>;
  onUnlockStudioWithTokens: (studio: StudioView) => Promise<void>;
  onResetToFree?: () => Promise<void>;
}

const PAID_STUDIOS: StudioView[] = [
  "study",
  "vision",
  "data",
  "code",
  "voice",
  "lab",
  "research",
];

const PROVIDERS: Array<{
  id: PaymentProvider;
  name: string;
  cards: string;
}> = [
  { id: "payme", name: "Payme", cards: "Uzcard · Humo" },
  { id: "click", name: "Click", cards: "Uzcard · Humo" },
  { id: "stripe", name: "Stripe", cards: "Visa · Mastercard" },
];

const COPY = {
  uz: {
    title: "AeroX tariflar va Token hamyoni",
    subtitle: "Kurs: 10 token = 12,500 UZS (1 token = 1,250 UZS)",
    tabPlans: "Tariflar (Pro / Ultra)",
    tabTokens: "Kartadan sotib olish",
    balance: "Token balansi",
    dailyUsed: "Bugun ishlatildi",
    weeklyUsed: "Shu hafta",
    limitDaily:
      "Kunlik bepul limitingiz (1 soat) tugadi. Davom etish uchun Pro yoki Ultra tarifni token bilan oching.",
    limitWeekly:
      "Haftalik bepul limitingiz (7 soat) tugadi. Davom etish uchun Pro yoki Ultra tarifni token bilan oching.",
    free: "Bepul",
    active: "Faol tarif",
    choose: "Free ga qaytish",
    unlockWith: "token bilan ochish",
    notEnough:
      "Token yetarli emas. Avval 'Kartadan sotib olish' bo'limidan haqiqiy bank kartasi orqali hisobni to'ldiring.",
    selectPack: "Tanlash",
    selected: "Tanlangan",
    singleTools: "Yakka holda pullik studiyalarni ochish (doimiy)",
    unlocked: "Ochilgan",
    checkoutTitle: "Bank kartasi orqali xavfsiz to'lov",
    providerLabel: "To'lov tizimini tanlang",
    connected: "Ulangan",
    notConnected: "Ulanmagan",
    payBtn: "Kartadan to'lash",
    openCheckout: "To'lov sahifasini ochish",
    pciNote:
      "Xavfsizlik qoidasi: Karta raqami va CVV to'g'ridan-to'g'ri AeroX ga kiritilmaydi. Karta haqiqiy ekanligi va mablag' yetarliligi faqat litsenziyaga ega bank shlyuzi (Payme, Click yoki Stripe) sahifasida tekshiriladi.",
  },
  en: {
    title: "AeroX Plans & Token Wallet",
    subtitle: "Rate: 10 tokens = 12,500 UZS (1 token = 1,250 UZS)",
    tabPlans: "Plans (Pro / Ultra)",
    tabTokens: "Buy with Card",
    balance: "Token balance",
    dailyUsed: "Used today",
    weeklyUsed: "This week",
    limitDaily:
      "Your daily free limit (1 hour) has been reached. Unlock Pro or Ultra with tokens to continue.",
    limitWeekly:
      "Your weekly free limit (7 hours) has been reached. Unlock Pro or Ultra with tokens to continue.",
    free: "Free",
    active: "Active plan",
    choose: "Switch to Free",
    unlockWith: "tokens to unlock",
    notEnough:
      "Not enough tokens. Top up using a real bank card in the 'Buy with Card' tab first.",
    selectPack: "Select",
    selected: "Selected",
    singleTools: "Unlock individual paid studios (permanent)",
    unlocked: "Unlocked",
    checkoutTitle: "Secure bank card checkout",
    providerLabel: "Choose payment provider",
    connected: "Connected",
    notConnected: "Not connected",
    payBtn: "Pay with card",
    openCheckout: "Open payment page",
    pciNote:
      "Security notice: Card numbers and CVV are never entered into AeroX directly. Real card validity and charges are verified exclusively by the licensed payment gateway (Payme, Click, or Stripe).",
  },
  ru: {
    title: "Тарифы AeroX и Кошелёк токенов",
    subtitle: "Курс: 10 токен = 12,500 UZS (1 токен = 1,250 UZS)",
    tabPlans: "Тарифы (Pro / Ultra)",
    tabTokens: "Купить картой",
    balance: "Баланс токенов",
    dailyUsed: "Сегодня использовано",
    weeklyUsed: "За неделю",
    limitDaily:
      "Дневной бесплатный лимит (1 час) исчерпан. Откройте Pro или Ultra за токены.",
    limitWeekly:
      "Недельный бесплатный лимит (7 часов) исчерпан. Откройте Pro или Ultra за токены.",
    free: "Бесплатно",
    active: "Текущий тариф",
    choose: "Перейти на Free",
    unlockWith: "токен для открытия",
    notEnough:
      "Недостаточно токенов. Сначала пополните баланс реальной картой во вкладке «Купить картой».",
    selectPack: "Выбрать",
    selected: "Выбрано",
    singleTools: "Открыть отдельные платные студии (навсегда)",
    unlocked: "Открыто",
    checkoutTitle: "Безопасная оплата банковской картой",
    providerLabel: "Выберите платёжную систему",
    connected: "Подключено",
    notConnected: "Не подключено",
    payBtn: "Оплатить картой",
    openCheckout: "Открыть страницу оплаты",
    pciNote:
      "Безопасность: Номер карты и CVV никогда не вводятся напрямую в AeroX. Подлинность карты и списание проверяются только лицензированным платёжным шлюзом (Payme, Click или Stripe).",
  },
};

export function PlansModal({
  open,
  onClose,
  language,
  userId,
  currentPlan,
  userTokens,
  unlockedFeatures,
  dailyUsedSeconds,
  weeklyUsedSeconds,
  limitReachedReason,
  initialTab = "plans",
  onUnlockPlanWithTokens,
  onUnlockStudioWithTokens,
  onResetToFree,
}: PlansModalProps) {
  const [tab, setTab] = useState<"plans" | "tokens">(initialTab);
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [busyStudio, setBusyStudio] = useState<StudioView | null>(null);
  const [busyReset, setBusyReset] = useState(false);
  const [selectedPack, setSelectedPack] = useState<number>(100);
  const [provider, setProvider] = useState<PaymentProvider>("payme");
  const [providersStatus, setProvidersStatus] = useState<ProviderStatus | null>(
    null
  );
  const [creatingCheckout, setCreatingCheckout] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "info" | "error";
    text: string;
  } | null>(null);

  const c = COPY[language];
  const t = UI_COPY[language];

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setNotice(null);
    setCheckoutUrl(null);

    let cancelled = false;
    fetch("/api/payments/providers")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { providers?: ProviderStatus } | null) => {
        if (cancelled || !data?.providers) return;
        setProvidersStatus(data.providers);
      })
      .catch(() => {
        if (!cancelled) {
          setProvidersStatus({ payme: false, click: false, stripe: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialTab]);

  if (!open) return null;

  const plans: PlanId[] = ["free", "pro", "ultra"];
  const activePack =
    TOKEN_PACKS.find((p) => p.tokens === selectedPack) || TOKEN_PACKS[2];

  const handlePlan = async (planId: PlanId) => {
    if (planId === currentPlan) return;
    setNotice(null);
    const cost = PLAN_DEFINITIONS[planId].tokenCost;
    if (cost > 0 && userTokens < cost) {
      setNotice({ tone: "info", text: c.notEnough });
      setTab("tokens");
      return;
    }
    setBusyPlan(planId);
    try {
      await onUnlockPlanWithTokens(planId, cost);
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Tarifni faollashtirishda xatolik.",
      });
    } finally {
      setBusyPlan(null);
    }
  };

  const handleCreateCheckout = async () => {
    setNotice(null);
    setCheckoutUrl(null);
    setCreatingCheckout(true);
    try {
      const resp = await fetch("/api/payments/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          packTokens: activePack.tokens,
          userId,
          language,
        }),
      });
      const data = (await resp.json()) as {
        checkoutUrl?: string;
        error?: string;
      };
      if (!resp.ok || !data.checkoutUrl) {
        setNotice({
          tone: "error",
          text:
            data.error ||
            "To'lov sahifasini ochib bo'lmadi. Qayta urinib ko'ring.",
        });
        return;
      }
      if (data.checkoutUrl.startsWith("https://")) {
        setCheckoutUrl(data.checkoutUrl);
      } else {
        setNotice({
          tone: "error",
          text: "To'lov havolasi xavfsizlik tekshiruvidan o'tmadi.",
        });
      }
    } catch {
      setNotice({
        tone: "error",
        text: "Server bilan aloqa o'rnatib bo'lmadi.",
      });
    } finally {
      setCreatingCheckout(false);
    }
  };

  const handleUnlockStudio = async (studio: StudioView) => {
    setNotice(null);
    const cost = STUDIO_TOKEN_COST[studio];
    if (userTokens < cost) {
      setNotice({ tone: "info", text: c.notEnough });
      setTab("tokens");
      return;
    }
    setBusyStudio(studio);
    try {
      await onUnlockStudioWithTokens(studio);
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Studiyani ochishda xatolik.",
      });
    } finally {
      setBusyStudio(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101319] p-5 sm:p-7 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
              {c.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {c.subtitle}
            </p>
          </div>
          {!limitReachedReason && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Limit Reached Banner */}
        {limitReachedReason && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            <Clock className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              {limitReachedReason === "daily" ? c.limitDaily : c.limitWeekly}
            </span>
          </div>
        )}

        {/* Balance + Usage Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#141821] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {c.balance}
              </p>
              <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                {userTokens.toLocaleString("uz-UZ")} token{" "}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  ({formatUzs(tokensToUzs(userTokens))})
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              {c.dailyUsed}:{" "}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                {formatUsageTime(dailyUsedSeconds, language)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {c.weeklyUsed}:{" "}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                {formatUsageTime(weeklyUsedSeconds, language)}
              </strong>
            </span>
            {onResetToFree &&
              (currentPlan !== "free" ||
                userTokens > 0 ||
                unlockedFeatures.length > 0) && (
                <button
                  type="button"
                  disabled={busyReset}
                  onClick={async () => {
                    setBusyReset(true);
                    setNotice(null);
                    try {
                      await onResetToFree();
                      setNotice({
                        tone: "info",
                        text:
                          language === "uz"
                            ? "Akkaunt Free (0 token) holatiga tiklandi. Endi Pro va Ultra qulflangan."
                            : language === "ru"
                            ? "Аккаунт сброшен на Free (0 токен). Pro и Ultra заблокированы."
                            : "Account reset to Free (0 tokens). Pro and Ultra are now locked.",
                      });
                    } catch (err) {
                      setNotice({
                        tone: "error",
                        text:
                          err instanceof Error
                            ? err.message
                            : "Tiklashda xatolik.",
                      });
                    } finally {
                      setBusyReset(false);
                    }
                  }}
                  className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer disabled:opacity-50"
                >
                  {busyReset
                    ? "..."
                    : language === "uz"
                    ? "Free (0 tok) ga tiklash"
                    : language === "ru"
                    ? "Сбросить на Free (0 ток)"
                    : "Reset to Free (0 tok)"}
                </button>
              )}
          </div>
        </div>

        {/* Notice */}
        {notice && (
          <div
            className={`mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
              notice.tone === "error"
                ? "border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300"
                : "border-[#2563EB]/40 bg-[#2563EB]/10 text-[#1D4ED8] dark:text-[#93C5FD]"
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice.text}</span>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="mb-5 inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#181C25] border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab("plans");
              setNotice(null);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === "plans"
                ? "bg-white dark:bg-[#252C3A] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {c.tabPlans}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("tokens");
              setNotice(null);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === "tokens"
                ? "bg-white dark:bg-[#252C3A] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {c.tabTokens}
          </button>
        </div>

        {/* Tab 1: Plans */}
        {tab === "plans" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              {plans.map((id) => {
                const p = PLAN_DEFINITIONS[id];
                const isActive = currentPlan === id;
                const isPro = id === "pro";
                const costUzs = tokensToUzs(p.tokenCost);

                return (
                  <div
                    key={id}
                    className={`flex flex-col rounded-2xl border p-5 transition-colors ${
                      isPro
                        ? "border-[#2563EB] bg-[#2563EB]/[0.03] dark:bg-[#2563EB]/[0.08]"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#141821]"
                    }`}
                  >
                    <div className="mb-4">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                          {p.name}
                        </h3>
                        <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                          {p.badge[language]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {p.tagline[language]}
                      </p>
                    </div>

                    <div className="mb-5">
                      <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {p.tokenCost === 0 ? c.free : `${p.tokenCost} tok`}
                      </span>
                      {p.tokenCost > 0 && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                          ≈ {formatUzs(costUzs)}
                        </p>
                      )}
                    </div>

                    <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 flex-1 mb-6">
                      {p.features[language].map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      disabled={isActive || busyPlan !== null}
                      onClick={() => void handlePlan(id)}
                      className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default tabular-nums ${
                        isActive
                          ? "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          : p.tokenCost > 0 && userTokens < p.tokenCost
                          ? "border border-slate-300 dark:border-slate-700 bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                          : isPro
                          ? "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                          : "bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90"
                      }`}
                    >
                      {busyPlan === id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : !isActive &&
                        p.tokenCost > 0 &&
                        userTokens < p.tokenCost ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : null}
                      <span>
                        {isActive
                          ? c.active
                          : id === "free"
                          ? c.choose
                          : userTokens < p.tokenCost
                          ? language === "uz"
                            ? `Token kerak (${p.tokenCost} tok)`
                            : language === "ru"
                            ? `Нужно ${p.tokenCost} токен`
                            : `Requires ${p.tokenCost} tok`
                          : `${p.tokenCost} ${c.unlockWith}`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Individual Paid Studio Unlocks */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                {c.singleTools}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PAID_STUDIOS.map((st) => {
                  const unlocked = hasStudioAccess(
                    st,
                    currentPlan,
                    unlockedFeatures
                  );
                  const cost = STUDIO_TOKEN_COST[st];
                  return (
                    <div
                      key={st}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141821] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {t.nav[st]}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {cost} tok · {formatUzs(tokensToUzs(cost))}
                        </p>
                      </div>
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          {c.unlocked}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyStudio !== null}
                          onClick={() => void handleUnlockStudio(st)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {busyStudio === st ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          <span>{cost} tok</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Real Bank Card Checkout */}
        {tab === "tokens" && (
          <div className="space-y-5">
            {/* Step 1: Select Pack */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {TOKEN_PACKS.map((pack) => {
                const isSelected = selectedPack === pack.tokens;
                return (
                  <button
                    key={pack.tokens}
                    type="button"
                    onClick={() => {
                      setSelectedPack(pack.tokens);
                      setCheckoutUrl(null);
                      setNotice(null);
                    }}
                    className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#2563EB] bg-[#2563EB]/[0.06] dark:bg-[#2563EB]/[0.12]"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#141821] hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                        {pack.label}
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[#2563EB] shrink-0" />
                      )}
                    </div>
                    <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {pack.tokens.toLocaleString("uz-UZ")}{" "}
                      <span className="text-xs font-medium text-slate-500">
                        tok
                      </span>
                    </p>
                    <p className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 mt-0.5">
                      {formatUzs(pack.uzs)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Step 2: Payment Gateway Selection */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#141821] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#2563EB]" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {c.checkoutTitle}
                  </h3>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {activePack.tokens.toLocaleString("uz-UZ")} tok ·{" "}
                  {formatUzs(activePack.uzs)}
                </span>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  {c.providerLabel}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PROVIDERS.map((item) => {
                    const isActive = provider === item.id;
                    const isConnected = providersStatus?.[item.id] ?? false;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setProvider(item.id);
                          setCheckoutUrl(null);
                          setNotice(null);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                          isActive
                            ? "border-[#2563EB] bg-white dark:bg-[#1A202D]"
                            : "border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#101319] hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.cards}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wide ${
                            isConnected
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {isConnected ? c.connected : c.notConnected}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {checkoutUrl ? (
                  <a
                    href={checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                  >
                    <span>
                      {c.openCheckout} ({formatUzs(activePack.uzs)})
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={creatingCheckout}
                    onClick={() => void handleCreateCheckout()}
                    className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 tabular-nums"
                  >
                    {creatingCheckout ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CreditCard className="w-4 h-4" />
                    )}
                    <span>
                      {c.payBtn} · {formatUzs(activePack.uzs)}
                    </span>
                  </button>
                )}
              </div>

              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>{c.pciNote}</span>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
