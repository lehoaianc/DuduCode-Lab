import { Box, Check } from 'lucide-react';
import { PART_CATALOG, type PartId, type PartSlot, type RobotConfig } from '../engine';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import type {
  HardwareReadinessResult,
  MissionDefinition,
  MissionEvaluationResult,
} from './missionTypes';

const SLOT_DOT_HEX: Readonly<Record<PartSlot, string>> = {
  chassis: '#0F766E',
  drivetrain: '#2563EB',
  manipulator: '#EA580C',
  sensor: '#7C3AED',
};

function isPartEquipped(config: RobotConfig, partId: PartId): boolean {
  const part = PART_CATALOG[partId];
  if (part.slot === 'chassis') return config.chassis === part.id;
  if (part.slot === 'drivetrain') return config.drivetrain === part.id;
  if (part.slot === 'manipulator') {
    return part.subSlot === 'front'
      ? config.frontTool === part.id
      : config.topTool === part.id;
  }
  return Boolean(config.sensors[part.id]);
}

export interface MissionBriefDeckProps {
  readonly mission: MissionDefinition;
  readonly evaluation: MissionEvaluationResult;
  readonly robotConfig: RobotConfig;
  readonly hardwareReadiness: HardwareReadinessResult;
  readonly onOpenCad: () => void;
}

export function MissionBriefDeck({
  mission,
  evaluation,
  robotConfig,
  hardwareReadiness,
  onOpenCad,
}: MissionBriefDeckProps) {
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);

  const count = evaluation.objectives.length;
  const gridCols =
    count >= 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : count === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1';

  return (
    <div className="shrink-0 bg-[#D5E6E1] border-t border-[#98BEB5] px-3 py-2 space-y-1.5 max-h-[146px] overflow-y-auto hw-scrollbar">
      {/* Row 1: High-Contrast Horizontal Objective Checklist */}
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E] shrink-0">
          {t.missions.objectivesHeading}
        </span>
        <div className={`flex-1 grid ${gridCols} gap-1.5 min-w-0`}>
          {evaluation.objectives.map((obj, idx) => (
            <div
              key={obj.id}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border-[1.5px] text-xs font-extrabold transition-colors shadow-2xs min-w-0 ${
                obj.completed
                  ? 'bg-[#D3EFE3] border-[#15803D] text-[#0B4F3A]'
                  : 'bg-white border-[#84B6AB] text-[#132A27]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {obj.completed ? (
                  <span className="w-4 h-4 rounded-full bg-[#15803D] text-white inline-flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                ) : (
                  <span className="w-4 h-4 rounded-full bg-[#E3F3F0] border border-[#0F766E]/45 text-[#0F766E] font-code text-[10px] font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                )}
                <span className="truncate">{obj.label[locale]}</span>
              </div>
              {obj.target > 1 && (
                <span
                  className={`font-code text-[11px] font-extrabold px-1.5 py-0 rounded tabular-nums shrink-0 ${
                    obj.completed
                      ? 'bg-[#15803D]/15 text-[#15803D]'
                      : 'bg-[#E3F3F0] text-[#0F766E]'
                  }`}
                >
                  {obj.current}/{obj.target}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Row 2: Sample-Commands-style Hardware Parts + Deep Teal 3D CAD Link */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[#A6C9C1]">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-extrabold text-[#3F5B56] mr-0.5">
            {t.missions.hardware.partsLabel}:
          </span>
          {mission.featuredParts.map((partId) => {
            const slot = PART_CATALOG[partId].slot;
            const equipped = isPartEquipped(robotConfig, partId);
            return (
              <span
                key={partId}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold shadow-2xs ${
                  equipped
                    ? 'bg-white border-[#8CB9AF] text-[#132A27]'
                    : 'bg-[#FEF3C7]/85 border-[#F59E0B] text-[#92400E]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: SLOT_DOT_HEX[slot] }}
                  aria-hidden="true"
                />
                <span>{t.engine.parts[partId]}</span>
                {equipped && (
                  <Check className="w-3 h-3 text-[#15803D] shrink-0" strokeWidth={2.75} aria-hidden="true" />
                )}
              </span>
            );
          })}
        </div>

        {!hardwareReadiness.ready && (
          <button
            type="button"
            onClick={onOpenCad}
            className="hw-keycap inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold bg-[#0F766E] hover:bg-[#115E59] text-white border border-[#0B5B55] border-b-[2px] border-b-[#073E39] cursor-pointer shrink-0"
          >
            <Box className="w-3 h-3" aria-hidden="true" />
            <span>{t.missions.hardware.openCad}</span>
          </button>
        )}
      </div>
    </div>
  );
}
