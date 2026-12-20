import React from "react";
import { BarChart3, CalendarDays, Home, User } from "lucide-react";
import { cn } from "../utils";
import { useT } from "../features/i18n/useI18n";
import type { TranslationKey } from "../application/i18n/translate";

/** Top-level pages. "dashboard" is the Today tab; on desktop it is the full dashboard. */
export type AppPage = "dashboard" | "plan" | "history" | "settings";

interface TabBarProps {
  active: AppPage;
  onSelect: (page: AppPage) => void;
}

const TABS: { page: AppPage; label: TranslationKey; Icon: typeof Home }[] = [
  { page: "dashboard", label: "tab.today", Icon: Home },
  { page: "plan", label: "tab.plan", Icon: CalendarDays },
  { page: "history", label: "tab.progress", Icon: BarChart3 },
  { page: "settings", label: "tab.you", Icon: User },
];

export const TabBar: React.FC<TabBarProps> = ({ active, onSelect }) => {
  const t = useT();
  return (
    <nav
      aria-label={t("tab.navLabel")}
      className="md:hidden fixed bottom-0 inset-x-0 z-50 grid grid-cols-4 border-t border-borderStrong bg-background/95 backdrop-blur pt-2"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.5rem)" }}
    >
      {TABS.map(({ page, label, Icon }) => {
        const selected = active === page;
        return (
          <button
            key={page}
            type="button"
            onClick={() => onSelect(page)}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-lg",
              selected ? "text-primary" : "text-labelSecondary"
            )}
          >
            <Icon size={24} aria-hidden="true" />
            {t(label)}
          </button>
        );
      })}
    </nav>
  );
};
