import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useLanguage, useT } from "../../i18n/useI18n";

interface StepperProps {
  value: number;
  step: number;
  min: number;
  max: number;
  /** 1 allows one decimal (kg), 0 keeps whole numbers (reps). */
  decimals: 0 | 1;
  label: string;
  unit?: string;
  onChange: (value: number) => void;
}

const normalize = (raw: number, min: number, max: number, decimals: 0 | 1): number => {
  const bounded = Math.min(max, Math.max(min, raw));
  return decimals === 1 ? Math.round(bounded * 10) / 10 : Math.round(bounded);
};

export const Stepper: React.FC<StepperProps> = ({ value, step, min, max, decimals, label, unit, onChange }) => {
  const t = useT();
  const { language } = useLanguage();
  const shown = language === "pt" ? String(value).replace(".", ",") : String(value);
  // While typing, show what was typed (so "6." or "62," survive); otherwise the committed value.
  const [draft, setDraft] = useState<string | null>(null);

  const move = (direction: 1 | -1) => {
    setDraft(null);
    onChange(normalize(value + direction * step, min, max, decimals));
  };

  const handleType = (text: string) => {
    setDraft(text);
    const parsed = Number(text.replace(",", ".").trim());
    if (text.trim() === "" || Number.isNaN(parsed)) return;
    onChange(normalize(parsed, min, max, decimals));
  };

  const button =
    "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surfaceHighlight text-label active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50";

  return (
    <div className="flex w-full flex-col gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-labelSecondary">{label}</span>
      <div className="flex w-full items-center justify-between gap-3">
        <button type="button" className={button} aria-label={t("guided.decrease", { label })} onClick={() => move(-1)}>
          <Minus size={22} aria-hidden="true" />
        </button>
        <div className="flex min-w-16 flex-col items-center">
          <input
            type="text"
            inputMode="decimal"
            aria-label={label}
            value={draft ?? shown}
            onChange={(event) => handleType(event.target.value)}
            onBlur={() => setDraft(null)}
            className="w-20 bg-transparent text-center text-4xl font-bold tabular-nums text-label focus:outline-none"
          />
          {unit && <span className="text-xs font-semibold text-labelSecondary">{unit}</span>}
        </div>
        <button type="button" className={button} aria-label={t("guided.increase", { label })} onClick={() => move(1)}>
          <Plus size={22} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
