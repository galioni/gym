import React, { useState } from "react";
import { Dumbbell } from "lucide-react";
import { DayData } from "../../../../types";
import { Card } from "../../../../components/ui/Card";
import { useT } from "../../../i18n/useI18n";
import type { TranslationKey } from "../../../../application/i18n/translate";

interface DailyCheckCardProps {
  day: DayData;
  onUpdateField: (updates: Partial<DayData>) => void;
}

/**
 * Captures lightweight daily readiness fields separated from workout list details.
 */
export const DailyCheckCard: React.FC<DailyCheckCardProps> = ({ day, onUpdateField }) => {
  const t = useT();
  const [weightError, setWeightError] = useState<TranslationKey | null>(null);

  const handleWeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === "") {
      setWeightError(null);
      onUpdateField({ weight: "" });
      return;
    }
    const numeric = parseFloat(raw);
    if (isNaN(numeric) || numeric < 0) {
      setWeightError("check.errorPositive");
      return;
    }
    if (numeric > 500) {
      setWeightError("check.errorHigh");
      return;
    }
    setWeightError(null);
    onUpdateField({ weight: raw });
  };

  return (
    <Card
      className="motion-rise"
      title={
        <div className="flex items-center gap-2">
          <Dumbbell size={18} />
          <span>{t("check.title")}</span>
        </div>
      }
    >
      <div className="flex gap-4 items-start">
        <div className="w-36 shrink-0">
          <label className="text-xs text-labelTertiary font-medium uppercase tracking-[0.18em] block mb-1.5">
            {t("check.weight")}
          </label>
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            max="500"
            placeholder={t("check.weightPlaceholder")}
            value={day.weight}
            onChange={handleWeightChange}
            className={`w-full bg-background/50 border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 outline-none transition-colors ${weightError ? "border-danger/50 focus:ring-danger/40" : "border-border focus:ring-primary/50"}`}
          />
          {weightError && (
            <div className="mt-1 text-xs text-dangerText">{t(weightError)}</div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <label className="text-xs text-labelTertiary font-medium uppercase tracking-[0.18em] block mb-1.5">
            {t("check.notes")}
          </label>
          <input
            type="text"
            placeholder={t("check.notesPlaceholder")}
            value={day.checkNotes}
            onChange={(event) => onUpdateField({ checkNotes: event.target.value })}
            className="w-full bg-background/50 border border-border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 focus:ring-primary/50 outline-none"
          />
        </div>
      </div>
    </Card>
  );
};
