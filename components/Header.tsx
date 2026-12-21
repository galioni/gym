import React from 'react';
import { Crosshair, Settings, History, LogOut, Zap } from 'lucide-react';
import { SessionOption, SessionType } from '../types';
import { Button } from './ui/Button';
import { fromLocalDateKey } from '../utils';
import { SyncStatus } from '../application/sync/syncStatus';
import { useLanguage, useT } from '../features/i18n/useI18n';
import { SyncStatusIndicator } from '../features/sync/components/SyncStatusIndicator/SyncStatusIndicator';

interface HeaderProps {
  currentDate: string;
  onDateChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  sessionType: SessionType;
  sessionOptions: SessionOption[];
  onSessionTypeChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onJumpToday: () => void;
  onNavigateSettings: () => void;
  onNavigateHistory?: () => void;
  userEmail?: string;
  onSignOut?: () => Promise<void>;
  isSigningOut?: boolean;
  onUpgrade?: () => void;
  /** Sync state shown next to the navigation; clicking it opens Settings. */
  syncStatus?: SyncStatus;
  /** False when the user has no sessions yet: the date/session/today controls are hidden. */
  hasSessions: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentDate,
  onDateChange,
  sessionType,
  sessionOptions,
  onSessionTypeChange,
  onJumpToday,
  onNavigateSettings,
  onNavigateHistory,
  userEmail,
  onSignOut,
  isSigningOut,
  onUpgrade,
  syncStatus,
  hasSessions,
}) => {
  const t = useT();
  const { language } = useLanguage();
  const todayKey = new Date().toLocaleDateString('en-CA');
  const isToday = currentDate === todayKey;

  const formattedDate = fromLocalDateKey(currentDate).toLocaleDateString(language === 'pt' ? 'pt-BR' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <header className="sticky top-0 z-40 border-b border-border bar-surface motion-sweep">
      <div className="max-w-5xl mx-auto px-4 py-3 md:py-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <h1 className="display-title text-3xl md:text-4xl leading-none text-label">
              Daily Grind
            </h1>
            <p className="mt-1 text-labelSecondary text-xs font-medium tracking-[0.14em] uppercase">
              {formattedDate}
            </p>
            {userEmail && (
              <p className="hidden md:block text-[10px] text-labelTertiary tracking-[0.04em] truncate max-w-[160px]">{userEmail}</p>
            )}
          </div>

          {/* Mobile: sync state only. Navigation lives in the bottom tab bar. */}
          <div className="md:hidden flex items-center gap-0.5">
            {syncStatus && <SyncStatusIndicator status={syncStatus} onClick={onNavigateSettings} />}
          </div>

          {/* Desktop nav */}
          <div className="hidden md:flex items-end gap-3 bg-surface/60 border border-border rounded-2xl px-3 py-2">
            {hasSessions && (<>
            <div className="flex flex-col gap-1">
              <label className="h-4 text-[10px] text-labelTertiary font-bold uppercase tracking-[0.14em] flex items-center gap-1.5">
                {t('header.date')}
                {isToday && (
                  <span className="text-[9px] font-bold uppercase tracking-wider text-primary border border-primary/30 bg-primary/10 px-1 py-0 rounded">{t('header.today')}</span>
                )}
              </label>
              <input
                type="date"
                value={currentDate}
                onChange={onDateChange}
                className={`bg-background/70 border rounded-lg px-2 py-1 text-xs text-label focus:ring-1 focus:ring-primary outline-none hover:border-primary/60 transition-colors ${isToday ? "border-primary/40" : "border-border"}`}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="h-4 text-[10px] text-labelTertiary font-bold uppercase tracking-[0.14em] flex items-center">{t('header.session')}</label>
              <select
                value={sessionType}
                onChange={onSessionTypeChange}
                className="bg-background/70 border border-border rounded-lg px-2 py-1 text-xs text-label focus:ring-1 focus:ring-primary outline-none w-40 hover:border-primary/60 transition-colors"
              >
                {(() => {
                  const userOpts = sessionOptions.filter((o) => o.source !== "ai");
                  const aiOpts = sessionOptions.filter((o) => o.source === "ai");
                  if (aiOpts.length === 0) {
                    return sessionOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>);
                  }
                  return (
                    <>
                      {userOpts.length > 0 && (
                        <optgroup label={t('header.mySessions')}>
                          {userOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </optgroup>
                      )}
                      <optgroup label={t('header.aiGenerated')}>
                        {aiOpts.map((o) => <option key={o.value} value={o.value}>{o.label} [AI]</option>)}
                      </optgroup>
                    </>
                  );
                })()}
              </select>
            </div>

            <Button onClick={onJumpToday} size="sm" variant="ghost" className="gap-2 min-h-11 px-3 text-xs">
              <Crosshair size={12} />
              {t('header.today')}
            </Button>
            </>)}

            {onUpgrade && (
              <button
                onClick={onUpgrade}
                className="flex items-center gap-1.5 px-3 h-11 rounded-xl text-xs font-semibold text-warningText border border-amber-400/30 hover:bg-amber-400/10 hover:text-warningText transition-colors"
              >
                <Zap size={12} />
                {t('header.upgrade')}
              </button>
            )}

            <div className="flex gap-1 ml-1 pl-3 border-l border-border">
              {syncStatus && <SyncStatusIndicator status={syncStatus} onClick={onNavigateSettings} showLabel />}
              {onNavigateHistory && (
                <Button onClick={onNavigateHistory} size="icon" variant="ghost" title={t('header.history')} className="h-11 w-11">
                  <History size={14} />
                </Button>
              )}
              <Button onClick={onNavigateSettings} size="icon" variant="ghost" title={t('header.settings')} className="h-11 w-11">
                <Settings size={14} />
              </Button>
              {onSignOut && (
                <Button onClick={() => void onSignOut()} size="icon" variant="ghost" title={t('header.signOut')} disabled={isSigningOut} className="h-11 w-11">
                  <LogOut size={14} />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
