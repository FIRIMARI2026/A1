import { useState } from "react";
import { ArrowRight, Check, Coins, Loader2, Lock } from "lucide-react";
import type { AppLanguage } from "../types";
import {
  formatUzs,
  PLAN_DEFINITIONS,
  tokensToUzs,
  type PlanId,
} from "../lib/plans";

interface FeatureGateProps {
  language: AppLanguage;
  requiredPlan: PlanId;
  featureName: string;
  featureDesc: string;
  studioTokenCost: number;
  userTokens: number;
  onUnlockWithTokens: () => Promise<void>;
  onUpgrade: () => void;
}

export function FeatureGate({
  language,
  requiredPlan,
  featureName,
  featureDesc,
  studioTokenCost,
  userTokens,
  onUnlockWithTokens,
  onUpgrade,
}: FeatureGateProps) {
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const planDef = PLAN_DEFINITIONS[requiredPlan];
  const hasEnough = userTokens >= studioTokenCost;
  const costUzs = tokensToUzs(studioTokenCost);

  const heading =
    language === "uz"
      ? `${featureName} — ${planDef.name} yoki token bilan`
      : language === "ru"
      ? `${featureName} — ${planDef.name} или за токены`
      : `${featureName} requires ${planDef.name} or tokens`;

  const handleUnlock = async () => {
    if (!hasEnough) {
      onUpgrade();
      return;
    }
    setError(null);
    setUnlocking(true);
    try {
      await onUnlockWithTokens();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === "uz"
          ? "Token bilan ochishda xatolik."
          : language === "ru"
          ? "Ошибка при открытии за токены."
          : "Failed to unlock with tokens."
      );
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="h-full flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12151C] p-6 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>

        <h2
          className="font-display text-2xl font-semibold text-slate-900 dark:text-white mb-2"
          style={{ textWrap: "balance" }}
        >
          {heading}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-5">
          {featureDesc}
        </p>

        {/* Current Token Balance */}
        <div className="mb-5 flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#181C25] px-4 py-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <Coins className="w-4 h-4 text-[#2563EB]" />
            {language === "uz"
              ? "Sizning balansingiz"
              : language === "ru"
              ? "Ваш баланс"
              : "Your balance"}
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
            {userTokens.toLocaleString("uz-UZ")} token ·{" "}
            <span className="text-slate-500 dark:text-slate-400 font-normal">
              {formatUzs(tokensToUzs(userTokens))}
            </span>
          </span>
        </div>

        <ul className="text-left space-y-2 mb-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#151922] p-4">
          {planDef.features[language].slice(0, 5).map((feat) => (
            <li
              key={feat}
              className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300"
            >
              <Check className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        {error && (
          <p className="mb-4 text-xs text-red-500 dark:text-red-400">{error}</p>
        )}

        <div className="space-y-2.5">
          {studioTokenCost > 0 && (
            <button
              type="button"
              disabled={unlocking}
              onClick={() => void handleUnlock()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {unlocking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Coins className="w-4 h-4" />
              )}
              <span className="tabular-nums">
                {hasEnough
                  ? language === "uz"
                    ? `${studioTokenCost} token bilan ochish (${formatUzs(costUzs)})`
                    : language === "ru"
                    ? `Открыть за ${studioTokenCost} токен (${formatUzs(costUzs)})`
                    : `Unlock with ${studioTokenCost} tokens (${formatUzs(costUzs)})`
                  : language === "uz"
                  ? `Token sotib olish (${studioTokenCost} token kerak)`
                  : language === "ru"
                  ? `Купить токены (нужно ${studioTokenCost})`
                  : `Buy tokens (${studioTokenCost} needed)`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onUpgrade}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
          >
            <span className="tabular-nums">
              {language === "uz"
                ? `${planDef.name} tarifini ochish (${planDef.tokenCost} token)`
                : language === "ru"
                ? `Открыть тариф ${planDef.name} (${planDef.tokenCost} токен)`
                : `Unlock ${planDef.name} plan (${planDef.tokenCost} tokens)`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {language === "uz"
            ? "Kurs: 10 token = 12,500 UZS · Bir marta ochilgan asbob doimiy faol qoladi."
            : language === "ru"
            ? "Курс: 10 токен = 12,500 UZS · Открытый инструмент остаётся навсегда."
            : "Rate: 10 tokens = 12,500 UZS · Individual unlocks stay active permanently."}
        </p>
      </div>
    </div>
  );
}
