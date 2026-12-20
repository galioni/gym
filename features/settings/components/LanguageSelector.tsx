import React from "react";
import { cn } from "../../../utils";
import type { Language } from "../../../application/i18n/language";
import { useLanguage, useT } from "../../i18n/useI18n";

/** Language names are shown in their own language on purpose, so they stay readable after a wrong switch. */
const OPTIONS: { id: Language; label: string }[] = [
  { id: "en", label: "English" },
  { id: "pt", label: "Português" },
];

export const LanguageSelector: React.FC = () => {
  const { language, setLanguage } = useLanguage();
  const t = useT();

  return (
    <div role="radiogroup" aria-label={t("settings.language")} className="grid grid-cols-2 gap-1 rounded-xl bg-fill/10 p-1">
      {OPTIONS.map(({ id, label }) => {
        const selected = language === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setLanguage(id)}
            className={cn(
              "inline-flex min-h-11 items-center justify-center rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
              selected ? "bg-surface text-label shadow-sm" : "text-labelSecondary hover:text-label"
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};
