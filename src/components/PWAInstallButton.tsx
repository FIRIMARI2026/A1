import { useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import type { AppLanguage } from "../types";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  language: AppLanguage;
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({
  language,
  compact = false,
  className = "",
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const label =
    language === "uz"
      ? compact
        ? "Ilova"
        : "Ilova sifatida o'rnatish"
      : language === "ru"
      ? compact
        ? "Установить"
        : "Установить приложение"
      : compact
      ? "Install"
      : "Install App";

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? "min-h-[36px] px-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141821] text-slate-700 dark:text-slate-200 hover:border-[#2563EB]/60"
            : "min-h-[40px] w-full px-3 bg-[#2563EB]/10 hover:bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA]"
        } ${className}`}
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-3 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161E] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#2563EB]/15 text-[#2563EB] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {language === "uz"
                    ? "AeroX’ni telefonga o‘rnatish"
                    : language === "ru"
                    ? "Установка AeroX на телефон"
                    : "Install AeroX on your device"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[#2563EB]">1.</span>
                  <span>
                    {language === "uz" ? (
                      <>
                        Safari pastidagi{" "}
                        <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-white">
                          <Share className="w-3.5 h-3.5" /> Ulashish
                        </strong>{" "}
                        tugmasini bosing.
                      </>
                    ) : language === "ru" ? (
                      <>Нажмите кнопку «Поделиться» в нижней панели Safari.</>
                    ) : (
                      <>Tap the Share button in the Safari toolbar.</>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[#2563EB]">2.</span>
                  <span>
                    {language === "uz" ? (
                      <>
                        <strong className="text-slate-900 dark:text-white">
                          «Bosh ekranga qo‘shish»
                        </strong>{" "}
                        (Add to Home Screen) bandini tanlang.
                      </>
                    ) : language === "ru" ? (
                      <>Выберите «На экран “Домой”».</>
                    ) : (
                      <>Scroll down and tap “Add to Home Screen”.</>
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[#2563EB]">1.</span>
                  <span>
                    {language === "uz"
                      ? "Brauzer menyusini (⋮) yoki manzil satridagi o‘rnatish belgisini bosing."
                      : language === "ru"
                      ? "Откройте меню браузера (⋮) или значок установки в адресной строке."
                      : "Open the browser menu (⋮) or the install icon in the address bar."}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[#2563EB]">2.</span>
                  <span>
                    {language === "uz"
                      ? "«Ilovani o‘rnatish» yoki «Bosh ekranga qo‘shish» bandini tanlang."
                      : language === "ru"
                      ? "Выберите «Установить приложение» или «Добавить на главный экран»."
                      : "Tap “Install app” or “Add to Home screen”."}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full min-h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold text-slate-900 dark:text-white transition-colors cursor-pointer"
            >
              {language === "uz"
                ? "Tushunarli"
                : language === "ru"
                ? "Понятно"
                : "Got it"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
