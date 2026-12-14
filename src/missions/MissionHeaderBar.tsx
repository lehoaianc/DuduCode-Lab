import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PART_CATALOG, type PartId, type PartSlot } from '../engine';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { MISSION_CATALOG } from './missionCatalog';
import type {
  MissionDefinition,
  MissionDifficulty,
} from './missionTypes';

const SLOT_DOT_HEX: Readonly<Record<PartSlot, string>> = {
  chassis: '#0F766E',
  drivetrain: '#2563EB',
  manipulator: '#EA580C',
  sensor: '#7C3AED',
};

const DIFFICULTY_ORDER: readonly MissionDifficulty[] = ['beginner', 'intermediate', 'advanced'];
const DIFFICULTY_DOT_HEX: Readonly<Record<MissionDifficulty, string>> = {
  beginner: '#0F766E',
  intermediate: '#D97706',
  advanced: '#2563EB',
};

export interface MissionHeaderBarProps {
  readonly activeMission: MissionDefinition;
  readonly completedMissionIds: readonly string[];
  readonly onSelectMission: (id: string) => void;
  readonly onPrevMission: () => void;
  readonly onNextMission: () => void;
}

export function MissionHeaderBar({
  activeMission,
  completedMissionIds,
  onSelectMission,
  onPrevMission,
  onNextMission,
}: MissionHeaderBarProps) {
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [selectorPos, setSelectorPos] = useState<{ left: number; top: number; width: number } | null>(null);
  const [hintPos, setHintPos] = useState<{ right: number; top: number; width: number } | null>(null);

  const selectorBtnRef = useRef<HTMLButtonElement | null>(null);
  const selectorPopoverRef = useRef<HTMLDivElement | null>(null);
  const hintBtnRef = useRef<HTMLButtonElement | null>(null);
  const hintPopoverRef = useRef<HTMLDivElement | null>(null);

  const completedSet = new Set(completedMissionIds);
  const isCompleted = completedSet.has(activeMission.id);

  useEffect(() => {
    setHintOpen(false);
  }, [activeMission.id]);

  useEffect(() => {
    if (!drawerOpen) return;
    const update = () => {
      const rect = selectorBtnRef.current?.getBoundingClientRect();
      if (!rect || typeof window === 'undefined') return;
      const width = Math.min(440, Math.max(300, window.innerWidth - 24));
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      const top = Math.min(rect.bottom + 6, window.innerHeight - 240);
      setSelectorPos({ left, top, width });
    };
    update();

    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (selectorPopoverRef.current?.contains(target)) return;
      if (selectorBtnRef.current?.contains(target)) return;
      setDrawerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };

    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', update);
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!hintOpen) return;
    const update = () => {
      const rect = hintBtnRef.current?.getBoundingClientRect();
      if (!rect || typeof window === 'undefined') return;
      const width = Math.min(340, Math.max(240, window.innerWidth - 24));
      const right = Math.max(12, window.innerWidth - rect.right);
      const top = Math.min(rect.bottom + 6, window.innerHeight - 140);
      setHintPos({ right, top, width });
    };
    update();

    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (hintPopoverRef.current?.contains(target)) return;
      if (hintBtnRef.current?.contains(target)) return;
      setHintOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHintOpen(false);
    };

    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', update);
    };
  }, [hintOpen]);

  return (
    <div className="px-3 py-1.5 bg-[#D5E6E1] border-b border-[#98BEB5] flex items-center justify-between gap-2">
      {/* Left: Prev / Selector Trigger / Next */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onPrevMission}
          aria-label={t.missions.prevMission}
          title={t.missions.prevMission}
          className="hw-keycap p-1 rounded-lg bg-white hover:bg-[#F0FAF7] text-[#0F766E] border border-[#8EBAB0] border-b-[2px] border-b-[#73A398] cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          ref={selectorBtnRef}
          type="button"
          onClick={() => {
            setHintOpen(false);
            setDrawerOpen((prev) => !prev);
          }}
          aria-expanded={drawerOpen}
          aria-label={t.missions.selectorAria}
          className={`hw-keycap inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-b-[2px] cursor-pointer shadow-2xs min-w-0 max-w-[270px] sm:max-w-[360px] ${
            isCompleted
              ? 'bg-[#D8F0E5] hover:bg-[#CBE9DC] border-[#4EA685] border-b-[#36896A] text-[#0B4F3A]'
              : 'bg-white hover:bg-[#F3FBF9] border-[#7EB0A5] border-b-[#5F968A] text-[#132A27]'
          }`}
        >
          <span
            className={`font-code text-[11px] font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
              isCompleted ? 'bg-[#15803D] text-white' : 'bg-[#0F766E] text-white'
            }`}
          >
            {activeMission.code}
          </span>
          <span className="text-xs font-extrabold truncate">{activeMission.title[locale]}</span>
          {isCompleted && (
            <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" strokeWidth={2.75} aria-hidden="true" />
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#3F5B56] shrink-0 transition-transform ${
              drawerOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onNextMission}
          aria-label={t.missions.nextMission}
          title={t.missions.nextMission}
          className="hw-keycap p-1 rounded-lg bg-white hover:bg-[#F0FAF7] text-[#0F766E] border border-[#8EBAB0] border-b-[2px] border-b-[#73A398] cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Right: Warm Amber Hint Toggle */}
      <button
        ref={hintBtnRef}
        type="button"
        onClick={() => {
          setDrawerOpen(false);
          setHintOpen((prev) => !prev);
        }}
        aria-expanded={hintOpen}
        className={`hw-keycap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border border-b-[2px] cursor-pointer shrink-0 ${
          hintOpen
            ? 'bg-[#F59E0B] text-white border-[#B45309] border-b-[#92400E]'
            : 'bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border-[#F59E0B] border-b-[#D97706]'
        }`}
      >
        <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.missions.hintShow}</span>
      </button>

      {/* Hint Popover */}
      {hintOpen &&
        hintPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={hintPopoverRef}
            role="dialog"
            aria-label={t.missions.hintTitle}
            style={{
              position: 'fixed',
              right: hintPos.right,
              top: hintPos.top,
              width: hintPos.width,
              zIndex: 60,
            }}
            className="rounded-xl bg-[#FFFDF7] border-2 border-[#F59E0B] shadow-[0_14px_30px_-8px_rgba(180,83,9,0.28)] overflow-hidden"
          >
            <div className="px-3.5 py-2 bg-[#FEF3C7] border-b border-[#FCD34D] flex items-center gap-1.5 text-[11px] font-extrabold text-[#92400E]">
              <Lightbulb className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
              <span>{t.missions.hintTitle}</span>
            </div>
            <p className="px-3.5 py-2.5 text-xs font-semibold text-[#132A27] leading-relaxed">
              {activeMission.hint[locale]}
            </p>
          </div>,
          document.body
        )}

      {/* High-Contrast Mission Selector Popover */}
      {drawerOpen &&
        selectorPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={selectorPopoverRef}
            role="dialog"
            aria-label={t.missions.selectorAria}
            style={{
              position: 'fixed',
              left: selectorPos.left,
              top: selectorPos.top,
              width: selectorPos.width,
              zIndex: 60,
            }}
            className="rounded-xl overflow-hidden bg-white border-2 border-[#0F766E] shadow-[0_22px_44px_-12px_rgba(15,118,110,0.36)]"
          >
            <div className="px-4 py-2.5 bg-[#0F766E] text-white flex items-center justify-between">
              <span className="font-heading text-xs font-extrabold uppercase tracking-wider">
                {t.missions.selectorTitle}
              </span>
            </div>

            <div className="max-h-[430px] overflow-y-auto hw-scrollbar">
              {DIFFICULTY_ORDER.map((diff) => {
                const group = MISSION_CATALOG.filter((m) => m.difficulty === diff);
                return (
                  <div key={diff}>
                    <div className="px-4 py-1.5 bg-[#D4E6E1] border-y border-[#A6C9C1] flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: DIFFICULTY_DOT_HEX[diff] }}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#132A27]">
                        {t.missions.difficulty[diff]}
                      </span>
                    </div>

                    <div className="divide-y divide-[#D8E7E3]">
                      {group.map((mission) => {
                        const isSelected = mission.id === activeMission.id;
                        const done = completedSet.has(mission.id);
                        return (
                          <button
                            key={mission.id}
                            type="button"
                            onClick={() => {
                              onSelectMission(mission.id);
                              setDrawerOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 transition-colors cursor-pointer flex items-start gap-2.5 border-l-4 ${
                              done
                                ? isSelected
                                  ? 'bg-[#C4E7D7] border-l-[#15803D]'
                                  : 'bg-[#D8F0E5] hover:bg-[#CBE9DC] border-l-[#15803D]'
                                : isSelected
                                  ? 'bg-[#E3F4F0] border-l-[#0F766E]'
                                  : 'bg-white hover:bg-[#EBF7F4] border-l-transparent'
                            }`}
                          >
                            <span
                              className={`font-code text-[11px] font-extrabold px-1.5 py-0.5 rounded shrink-0 mt-0.5 tabular-nums ${
                                done
                                  ? 'bg-[#15803D] text-white'
                                  : isSelected
                                    ? 'bg-[#0F766E] text-white'
                                    : 'bg-[#E2F2EE] text-[#0F766E]'
                              }`}
                            >
                              {mission.code}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[13px] font-extrabold truncate ${
                                    done ? 'text-[#0B4F3A]' : 'text-[#0F2421]'
                                  }`}
                                >
                                  {mission.title[locale]}
                                </span>
                                {done && (
                                  <span className="w-5 h-5 rounded-full bg-[#15803D] text-white inline-flex items-center justify-center shrink-0">
                                    <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {mission.featuredParts.map((partId: PartId) => {
                                  const slot = PART_CATALOG[partId].slot;
                                  return (
                                    <span
                                      key={partId}
                                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white text-[#132A27] border border-[#9BBFB6] shadow-2xs text-[11px] font-bold"
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: SLOT_DOT_HEX[slot] }}
                                        aria-hidden="true"
                                      />
                                      <span>{t.engine.parts[partId]}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
