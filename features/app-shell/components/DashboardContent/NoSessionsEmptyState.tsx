import React, { useState } from "react";
import { Button } from "../../../../components/ui/Button";
import { useT } from "../../../i18n/useI18n";
import { localizeMessage } from "../../../i18n/localizeMessage";
import { CreateSessionTypeResult } from "../../../../application/workout/sessionTypes/sessionTypeRules";

interface NoSessionsEmptyStateProps {
  onCreate: (label: string) => Promise<CreateSessionTypeResult>;
  onGenerateWithAi: () => void;
}

export const NoSessionsEmptyState: React.FC<NoSessionsEmptyStateProps> = ({ onCreate, onGenerateWithAi }) => {
  const t = useT();
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmed = label.trim();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const result = await onCreate(trimmed);
      setError(result.status === "error" ? localizeMessage(t, result.message) : null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="bg-surface/50 border border-border rounded-2xl p-3 space-y-3 motion-rise"
    >
      <div>
        <h1 className="display-title text-2xl sm:text-3xl text-label leading-tight">{t("empty.title")}</h1>
        <p className="text-sm text-labelSecondary mt-0.5">
          {t("empty.body")}
        </p>
      </div>
      <div className="space-y-1">
        <label
          htmlFor="first-session-name"
          className="h-5 text-xs text-labelTertiary font-medium uppercase tracking-[0.14em] flex items-center"
        >
          {t("empty.name")}
        </label>
        <input
          id="first-session-name"
          type="text"
          value={label}
          onChange={(event) => {
            setLabel(event.target.value);
            setError(null);
          }}
          placeholder={t("empty.placeholder")}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "first-session-error" : undefined}
          className="w-full bg-background/80 border border-border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 focus:ring-primary/50 outline-none"
        />
        {error && (
          <p id="first-session-error" role="alert" className="text-xs text-dangerText">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" variant="primary" className="w-full" disabled={!trimmed || isSubmitting}>
        {t("empty.create")}
      </Button>
      <Button type="button" variant="ghost" className="w-full text-xs" onClick={onGenerateWithAi}>
        {t("empty.ai")}
      </Button>
    </form>
  );
};
