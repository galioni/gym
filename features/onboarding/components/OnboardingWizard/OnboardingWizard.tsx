import React, { useState } from "react";
import { Dumbbell, Loader2, Sparkles } from "lucide-react";
import { GeneratedPlanMeta, PlanParams, Templates } from "../../../../types";
import { Button } from "../../../../components/ui/Button";
import { useAuthSession } from "../../../auth/hooks/useAuthSession";
import { cn } from "../../../../utils";
import { localizedRetryWait } from "../../utils/formatRetryWait";
import { useSubscription } from "../../../billing/hooks/useSubscription";
import type { TranslationKey } from "../../../../application/i18n/translate";
import { useT } from "../../../i18n/useI18n";

interface OnboardingWizardProps {
  onComplete: (templates: Templates, params: PlanParams, meta?: GeneratedPlanMeta) => Promise<void>;
  onSkip: () => void;
  initialValues?: PlanParams;
}

type Goal = "strength" | "muscle" | "weight_loss" | "endurance" | "active";
type Experience = "beginner" | "intermediate" | "advanced";
type Equipment = "full_gym" | "home_gym" | "minimal" | "bodyweight";
type Duration = "30" | "45" | "60" | "90";
type BodyFocus =
  | "full_body"
  | "chest"
  | "back"
  | "shoulders"
  | "arms"
  | "core"
  | "legs"
  | "glutes"
  | "cardio";

const GOALS: { value: Goal; label: TranslationKey; sub: TranslationKey }[] = [
  { value: "strength", label: "onb.goal.strength", sub: "onb.goal.strength.sub" },
  { value: "muscle", label: "onb.goal.muscle", sub: "onb.goal.muscle.sub" },
  { value: "weight_loss", label: "onb.goal.weight_loss", sub: "onb.goal.weight_loss.sub" },
  { value: "endurance", label: "onb.goal.endurance", sub: "onb.goal.endurance.sub" },
  { value: "active", label: "onb.goal.active", sub: "onb.goal.active.sub" },
];

const EXPERIENCE_LEVELS: { value: Experience; label: TranslationKey; sub: TranslationKey }[] = [
  { value: "beginner", label: "onb.exp.beginner", sub: "onb.exp.beginner.sub" },
  { value: "intermediate", label: "onb.exp.intermediate", sub: "onb.exp.intermediate.sub" },
  { value: "advanced", label: "onb.exp.advanced", sub: "onb.exp.advanced.sub" },
];

const EQUIPMENT_OPTIONS: { value: Equipment; label: TranslationKey; sub: TranslationKey }[] = [
  { value: "full_gym", label: "onb.equip.full_gym", sub: "onb.equip.full_gym.sub" },
  { value: "home_gym", label: "onb.equip.home_gym", sub: "onb.equip.home_gym.sub" },
  { value: "minimal", label: "onb.equip.minimal", sub: "onb.equip.minimal.sub" },
  { value: "bodyweight", label: "onb.equip.bodyweight", sub: "onb.equip.bodyweight.sub" },
];

const BODY_FOCUS_OPTIONS: { value: BodyFocus; label: TranslationKey }[] = [
  { value: "full_body", label: "onb.focus.full_body" },
  { value: "chest", label: "onb.focus.chest" },
  { value: "back", label: "onb.focus.back" },
  { value: "shoulders", label: "onb.focus.shoulders" },
  { value: "arms", label: "onb.focus.arms" },
  { value: "core", label: "onb.focus.core" },
  { value: "legs", label: "onb.focus.legs" },
  { value: "glutes", label: "onb.focus.glutes" },
  { value: "cardio", label: "onb.focus.cardio" },
];

const DURATIONS: Duration[] = ["30", "45", "60", "90"];

function OptionCard<T extends string>({
  value,
  selected,
  label,
  sub,
  onClick,
}: {
  value: T;
  selected: boolean;
  label: string;
  sub?: string;
  onClick: (v: T) => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onClick(value)}
      className={cn(
        "w-full text-left px-4 py-3 rounded-2xl border transition-all duration-150",
        selected
          ? "border-primary bg-primary/15 text-label"
          : "border-border bg-fill/5 text-labelSecondary hover:border-borderStrong hover:bg-fill/10"
      )}
    >
      <div className="text-sm font-medium">{label}</div>
      {sub && <div className="text-xs text-labelTertiary mt-0.5">{sub}</div>}
    </button>
  );
}

function DayButton({ n, selected, onClick }: { n: number; selected: boolean; onClick: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={t("onb.days.n", { n })}
      onClick={onClick}
      className={cn(
        "h-11 w-11 rounded-xl text-sm font-bold border transition-all duration-150",
        selected
          ? "border-primary bg-primary/20 text-primary"
          : "border-border bg-fill/5 text-labelSecondary hover:border-borderStrong"
      )}
    >
      {n}
    </button>
  );
}

const GENERATING_STEPS: TranslationKey[] = ["onb.gen.1", "onb.gen.2", "onb.gen.3", "onb.gen.4"];

function GeneratingText() {
  const t = useT();
  const [step, setStep] = React.useState(0);
  React.useEffect(() => {
    const id = window.setInterval(() => {
      setStep((s) => (s + 1) % GENERATING_STEPS.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, []);
  return <span>{t(GENERATING_STEPS[step])}</span>;
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-labelSecondary">{label}</p>
      {children}
    </div>
  );
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete, onSkip, initialValues }) => {
  const t = useT();
  const { session } = useAuthSession();
  const isRebuilding = !!initialValues;
  const [goal, setGoal] = useState<Goal | null>(initialValues?.goal ?? null);
  const [experience, setExperience] = useState<Experience | null>(initialValues?.experience ?? null);
  const [daysPerWeek, setDaysPerWeek] = useState<number | null>(initialValues?.daysPerWeek ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(initialValues?.equipment ?? null);
  const [duration, setDuration] = useState<Duration | null>(initialValues?.duration ?? null);
  const [bodyFocus, setBodyFocus] = useState<BodyFocus[]>((initialValues?.bodyFocus ?? []) as BodyFocus[]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when the refusal came from the Free plan's daily limit, so the message can offer the way out.
  const [errorOffersUpgrade, setErrorOffersUpgrade] = useState(false);
  const { startCheckout } = useSubscription();

  const toggleBodyFocus = (area: BodyFocus) => {
    setBodyFocus((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const canGenerate = goal && experience && daysPerWeek && equipment && duration;

  const handleGenerate = async () => {
    if (!canGenerate || !session) return;
    setIsGenerating(true);
    setError(null);
    setErrorOffersUpgrade(false);

    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ goal, experience, daysPerWeek, equipment, duration, bodyFocus: bodyFocus.length > 0 ? bodyFocus : undefined }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string; retryAfter?: number; plan?: string };
        if (res.status === 429) {
          const wait = body.retryAfter && body.retryAfter > 0
            ? t("onb.err.tryIn", { wait: localizedRetryWait(t, body.retryAfter) })
            : t("onb.err.tryLater");
          // A refusal that names the plan carries its own explanation (what Free includes, what Pro adds); that text comes from the server.
          const reason = body.plan && body.error ? body.error : t("onb.err.limit");
          if (body.plan === "free") setErrorOffersUpgrade(true);
          throw new Error(`${reason} ${wait}`);
        }
        if (res.status >= 500) {
          throw new Error(t("onb.err.server"));
        }
        throw new Error(body.error ?? t("onb.err.failed"));
      }

      const { templates, split, schedule, progression, notes } = await res.json() as {
        templates: Templates;
        split?: string;
        schedule?: string[];
        progression?: string;
        notes?: string;
      };
      const params: PlanParams = { goal: goal!, experience: experience!, daysPerWeek: daysPerWeek!, equipment: equipment!, duration: duration!, bodyFocus };
      const meta: GeneratedPlanMeta | undefined = split && schedule && progression
        ? { split, schedule, progression, notes }
        : undefined;
      const stamped = Object.fromEntries(
        Object.entries(templates).map(([k, v]) => [k, { ...v, source: "ai" as const }])
      ) as typeof templates;
      await onComplete(stamped, params, meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("onb.err.generic"));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-start justify-center px-4 py-10">
      <div className="w-full max-w-lg space-y-6">

        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 text-primary mb-2">
            <Dumbbell size={22} />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Daily Grind</span>
          </div>
          <h1 className="text-3xl font-bold text-label">{isRebuilding ? t("onb.title.rebuild") : t("onb.title.build")}</h1>
          <p className="text-sm text-labelSecondary">{isRebuilding ? t("onb.sub.rebuild") : t("onb.sub.build")}</p>
        </div>

        <div className="rounded-[1.4rem] border border-border bg-surface/60 backdrop-blur-xl p-5 space-y-5">

          <Section label={t("onb.goal.label")}>
            <div role="radiogroup" aria-label={t("onb.goal.aria")} className="grid grid-cols-1 gap-2">
              {GOALS.map((g) => (
                <OptionCard key={g.value} value={g.value} selected={goal === g.value} label={t(g.label)} sub={t(g.sub)} onClick={setGoal} />
              ))}
            </div>
          </Section>

          <Section label={t("onb.exp.label")}>
            <div role="radiogroup" aria-label={t("onb.exp.label")} className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {EXPERIENCE_LEVELS.map((e) => (
                <OptionCard key={e.value} value={e.value} selected={experience === e.value} label={t(e.label)} sub={t(e.sub)} onClick={setExperience} />
              ))}
            </div>
          </Section>

          <Section label={t("onb.days.label")}>
            <div role="radiogroup" aria-label={t("onb.days.label")} className="flex gap-2">
              {[2, 3, 4, 5, 6].map((n) => (
                <DayButton key={n} n={n} selected={daysPerWeek === n} onClick={() => setDaysPerWeek(n)} />
              ))}
            </div>
          </Section>

          <Section label={t("onb.equip.label")}>
            <div role="radiogroup" aria-label={t("onb.equip.label")} className="grid grid-cols-2 gap-2">
              {EQUIPMENT_OPTIONS.map((e) => (
                <OptionCard key={e.value} value={e.value} selected={equipment === e.value} label={t(e.label)} sub={t(e.sub)} onClick={setEquipment} />
              ))}
            </div>
          </Section>

          <Section label={t("onb.focus.label")}>
            <div role="group" aria-label={t("onb.focus.aria")} className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BODY_FOCUS_OPTIONS.map((b) => (
                <button
                  key={b.value}
                  type="button"
                  role="checkbox"
                  aria-checked={bodyFocus.includes(b.value)}
                  onClick={() => toggleBodyFocus(b.value)}
                  className={cn(
                    "py-2.5 px-3 rounded-xl text-sm font-medium border transition-all duration-150 text-left",
                    bodyFocus.includes(b.value)
                      ? "border-primary bg-primary/20 text-primary"
                      : "border-border bg-fill/5 text-labelSecondary hover:border-borderStrong"
                  )}
                >
                  {t(b.label)}
                </button>
              ))}
            </div>
          </Section>

          <Section label={t("onb.duration.label")}>
            <div role="radiogroup" aria-label={t("onb.duration.label")} className="flex gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={duration === d}
                  onClick={() => setDuration(d)}
                  className={cn(
                    "flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all duration-150",
                    duration === d
                      ? "border-primary bg-primary/20 text-primary"
                      : "border-border bg-fill/5 text-labelSecondary hover:border-borderStrong"
                  )}
                >
                  {t("settings.minutes", { n: d })}
                </button>
              ))}
            </div>
          </Section>

          {error && (
            <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-dangerText">
              <p>{error}</p>
              {errorOffersUpgrade && (
                <Button variant="primary" size="sm" className="mt-2" onClick={() => void startCheckout().catch(() => setError(t("settings.checkoutError")))}>
                  {t("settings.upgradePro")}
                </Button>
              )}
            </div>
          )}

          <Button
            variant="primary"
            size="md"
            className="w-full gap-2"
            onClick={() => void handleGenerate()}
            disabled={!canGenerate || isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <GeneratingText />
              </>
            ) : (
              <>
                <Sparkles size={16} />
                {t("onb.generate")}
              </>
            )}
          </Button>
        </div>

        <div className="text-center space-y-1">
          <button
            type="button"
            onClick={onSkip}
            className="w-full text-center text-xs text-labelTertiary hover:text-labelSecondary transition-colors py-2"
          >
            {isRebuilding ? t("onb.cancelRebuild") : t("onb.skip")}
          </button>
          {!isRebuilding && (
            <p className="text-[11px] text-labelTertiary leading-relaxed">
              {t("onb.skipNoteBefore")}<span className="text-labelTertiary">{t("workout.emptySettingsPath")}</span>{t("onb.skipNoteMiddle")}<span className="text-labelTertiary">{t("onb.skipAiPath")}</span>{t("onb.skipNoteAfter")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
