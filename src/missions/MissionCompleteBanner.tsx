import { ArrowRight, Check, CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { MISSION_CATALOG } from './missionCatalog';
import type { MissionDefinition } from './missionTypes';

export interface MissionCompleteBannerProps {
  readonly mission: MissionDefinition;
  readonly completedCount: number;
  readonly elapsedTimeSec: number;
  readonly onReplay: () => void;
  readonly onNextMission: () => void;
}

export function MissionCompleteBanner({
  mission,
  completedCount,
  elapsedTimeSec,
  onReplay,
  onNextMission,
}: MissionCompleteBannerProps) {
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);
  const allTenCleared = completedCount >= MISSION_CATALOG.length;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#0F2421]/36 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-[356px] rounded-2xl overflow-hidden bg-white border-2 border-[#0F766E] shadow-[0_24px_48px_-12px_rgba(15,118,110,0.45)]">
        {/* Rich Deep Studio Teal Header + Warm Amber-Gold Emblem */}
        <div className="bg-[#0F766E] text-white px-5 py-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FBBF24] text-[#0B4F4A] flex items-center justify-center shrink-0 shadow-xs">
            <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base font-extrabold leading-tight">
              {allTenCleared
                ? t.missions.completeBanner.allClearedTitle
                : t.missions.completeBanner.title}
            </div>
            <div className="text-xs font-semibold text-[#CCFBF1] truncate mt-0.5">
              {mission.code} • {mission.title[locale]}
            </div>
          </div>
        </div>

        {/* Crisp High-Contrast Body & Tactile Keycap Actions */}
        <div className="px-5 py-4 bg-[#F6FAF8] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#9AC2B9] font-code text-xs font-bold text-[#132A27] tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>
                {t.missions.completeBanner.timeLabel}: {elapsedTimeSec.toFixed(1)}s
              </span>
            </div>

            <div className="inline-flex items-center gap-1 text-xs font-extrabold text-[#15803D]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{mission.code}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="hw-keycap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#EAF4F1] text-[#132A27] border border-[#9AC2B9] border-b-[3px] border-b-[#7FAEA4] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>{t.missions.completeBanner.replay}</span>
            </button>

            <button
              type="button"
              onClick={onNextMission}
              className="hw-keycap inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-[#16A34A] hover:bg-[#15803D] text-white border border-[#15803D] border-b-[3px] border-b-[#14532D] cursor-pointer"
            >
              <span>{t.missions.completeBanner.nextMission}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
