import React from 'react';
import { Calendar, Activity, Crosshair } from 'lucide-react';
import { SessionOption, SessionType } from '../../../../types';
import { Button } from '../../../../components/ui/Button';
import { useT } from '../../../i18n/useI18n';

interface MobileSessionControlsProps {
  currentDate: string;
  onDateChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  sessionType: SessionType;
  sessionOptions: SessionOption[];
  onSessionTypeChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onJumpToday: () => void;
}

export const MobileSessionControls: React.FC<MobileSessionControlsProps> = ({
  currentDate,
  onDateChange,
  sessionType,
  sessionOptions,
  onSessionTypeChange,
  onJumpToday,
}) => {
  const t = useT();
  const todayKey = new Date().toLocaleDateString('en-CA');
  const isToday = currentDate === todayKey;

  return (
    <div className="md:hidden bg-surface/50 border border-border rounded-2xl p-3 space-y-3 motion-rise">
      <div className="flex items-end gap-3">
        <div className="space-y-1">
          <label className="h-5 text-xs text-labelTertiary font-medium uppercase tracking-[0.14em] flex items-center gap-1.5">
            <Calendar size={12} /> {t('header.date')}
            {isToday && (
              <span className="text-[9px] font-bold uppercase tracking-wider text-primary border border-primary/30 bg-primary/10 px-1 py-0 rounded">
                {t('header.today')}
              </span>
            )}
          </label>
          <input
            type="date"
            value={currentDate}
            onChange={onDateChange}
            className={`bg-background/80 border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 focus:ring-primary/50 outline-none ${
              isToday ? 'border-primary/40' : 'border-border'
            }`}
          />
        </div>
        <div className="flex-1 space-y-1 min-w-0">
          <label className="h-5 text-xs text-labelTertiary font-medium uppercase tracking-[0.14em] flex items-center gap-1.5">
            <Activity size={12} /> {t('header.session')}
          </label>
          <select
            value={sessionType}
            onChange={onSessionTypeChange}
            className="w-full bg-background/80 border border-border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 focus:ring-primary/50 outline-none"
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
      </div>
      <Button onClick={onJumpToday} variant="ghost" className="gap-2 min-h-11 text-xs w-full">
        <Crosshair size={14} />
        {t('header.today')}
      </Button>
    </div>
  );
};
