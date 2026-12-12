import {
  Copy,
  Crosshair,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { useSandboxStore } from '../store/sandboxStore';
import { useStudioStore } from '../store/studioStore';
import {
  ELEMENT_COLORS,
  FIELD_CATEGORIES,
  FIELD_ELEMENT_CATALOG,
  type ElementColor,
  type FieldElementCategory,
  type FieldElementType,
} from './fieldTypes';
import { useState } from 'react';

const ELEMENTS_BY_CATEGORY: Readonly<Record<FieldElementCategory, readonly FieldElementType[]>> = {
  pieces: ['game_ball', 'game_cube', 'metal_cube', 'heavy_crate'],
  obstacles: ['wall', 'low_barrier'],
  floor: ['line_straight', 'line_curve', 'color_pad'],
  goals: ['elevated_goal', 'catapult_basket'],
};

const COLOR_HEX: Readonly<Record<ElementColor, string>> = {
  red: '#EF4444',
  blue: '#2563EB',
  yellow: '#F59E0B',
};

export interface FieldToolkitBarProps {
  readonly disabled?: boolean;
}

export function FieldToolkitBar({ disabled = false }: FieldToolkitBarProps) {
  const [activeCategory, setActiveCategory] = useState<FieldElementCategory>('pieces');
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);

  const {
    layout,
    selectedElementId,
    robotSelected,
    placementTool,
    placementColor,
    placementTier,
    setPlacementTool,
    setPlacementColor,
    setPlacementTier,
    rotatePlacement,
    duplicateElement,
    removeElement,
    resetRobotStartPose,
    clearSelection,
  } = useSandboxStore();

  const selectedElement = selectedElementId
    ? layout.elements.find((e) => e.id === selectedElementId) ?? null
    : null;
  const selectedMeta = selectedElement ? FIELD_ELEMENT_CATALOG[selectedElement.type] : null;
  const placementMeta = placementTool ? FIELD_ELEMENT_CATALOG[placementTool] : null;

  const showColorPicker =
    (placementMeta?.supportsColor ?? false) || (selectedMeta?.supportsColor ?? false);
  const showTierPicker =
    (placementMeta?.supportsTier ?? false) || (selectedMeta?.supportsTier ?? false);
  const activeColor = selectedElement?.color ?? placementColor;
  const activeTier = selectedElement?.tier ?? placementTier;

  const robotDeg = Math.round(
    (((layout.startPose.headingRad * 180) / Math.PI) % 360 + 360) % 360
  );

  return (
    <div className="bg-[#DDEBE7] border-t border-[#A6C9C1] px-3 py-2.5 space-y-2">
      {/* Row 1: Category Tabs + Element Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div
          role="tablist"
          aria-label={t.sandbox.toolkit.title}
          className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#C6DBD5] border border-[#A6C9C1]"
        >
          {FIELD_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={disabled}
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'bg-[#0F766E] text-white shadow-2xs'
                    : 'text-[#3F5B56] hover:text-[#132A27] hover:bg-white/40'
                }`}
              >
                {t.sandbox.toolkit.categories[cat]}
              </button>
            );
          })}
        </div>

        <div className="h-4 w-px bg-[#A6C9C1] mx-0.5 hidden sm:block" aria-hidden="true" />

        <div className="flex flex-wrap items-center gap-1.5">
          {ELEMENTS_BY_CATEGORY[activeCategory].map((type) => {
            const isActive = placementTool === type;
            return (
              <button
                key={type}
                type="button"
                disabled={disabled}
                onClick={() => setPlacementTool(isActive ? null : type)}
                className={`hw-keycap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-b-[2px] cursor-pointer disabled:opacity-50 ${
                  isActive
                    ? 'bg-[#0F766E] text-white border-[#0B5B55]'
                    : 'bg-[#F6FAF8] hover:bg-white text-[#132A27] border-[#B4D0C9] border-b-[#97BCB3]'
                }`}
              >
                <span>+ {t.sandbox.toolkit.elements[type]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Contextual Options (Color / Tier / Selected Element or Robot Inspector) */}
      {(showColorPicker || showTierPicker || placementTool || selectedElement || robotSelected) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#B4D0C9]">
          <div className="flex flex-wrap items-center gap-2">
            {showColorPicker && (
              <div className="inline-flex items-center gap-1 bg-[#F6FAF8] border border-[#B4D0C9] rounded-lg px-2 py-0.5">
                <span className="text-[11px] font-bold text-[#3F5B56] mr-0.5">
                  {t.sandbox.toolkit.colorLabel}:
                </span>
                {ELEMENT_COLORS.map((col) => {
                  const active = activeColor === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      disabled={disabled}
                      aria-label={col}
                      onClick={() => setPlacementColor(col)}
                      style={{ backgroundColor: COLOR_HEX[col] }}
                      className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                        active ? 'ring-2 ring-offset-1 ring-[#132A27] scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {showTierPicker && (
              <div className="inline-flex items-center gap-1 bg-[#F6FAF8] border border-[#B4D0C9] rounded-lg p-0.5">
                {([1, 2] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    disabled={disabled}
                    onClick={() => setPlacementTier(tier)}
                    className={`px-2 py-0.5 rounded-md font-code text-[11px] font-bold cursor-pointer ${
                      activeTier === tier
                        ? 'bg-[#0F766E] text-white'
                        : 'text-[#3F5B56] hover:bg-[#E8F1EE]'
                    }`}
                  >
                    L{tier}
                  </button>
                ))}
              </div>
            )}

            {placementTool && (
              <div className="inline-flex items-center gap-1.5">
                {placementMeta?.supportsRotation && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => rotatePlacement(45)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[11px] font-bold text-[#132A27] cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3 text-[#0F766E]" />
                    <span>45°</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPlacementTool(null)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#FBBF24] text-[11px] font-bold text-[#92400E] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>{t.sandbox.toolkit.donePlacing}</span>
                </button>
              </div>
            )}
          </div>

          {/* Selected Element or Robot Quick Actions */}
          {selectedElement && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-code text-[11px] font-bold text-[#0F766E]">
                {t.sandbox.toolkit.elements[selectedElement.type]}
              </span>
              {selectedMeta?.supportsRotation && (
                <>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => rotatePlacement(-45)}
                    title="-45°"
                    className="p-1 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[#132A27] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => rotatePlacement(45)}
                    title="+45°"
                    className="p-1 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[#132A27] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => duplicateElement(selectedElement.id)}
                title={t.sandbox.toolkit.duplicate}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[11px] font-bold text-[#132A27] cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{t.sandbox.toolkit.duplicate}</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeElement(selectedElement.id)}
                title={t.sandbox.toolkit.delete}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] border border-[#FCA5A5] text-[11px] font-bold text-[#991B1B] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{t.sandbox.toolkit.delete}</span>
              </button>
            </div>
          )}

          {robotSelected && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-code text-[11px] font-bold text-[#0F766E]">
                <Crosshair className="w-3 h-3" />
                <span>
                  {t.sandbox.toolkit.robotPose}: ({Math.round(layout.startPose.position.x * 100)},{' '}
                  {Math.round(layout.startPose.position.y * 100)}) • {robotDeg}°
                </span>
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => rotatePlacement(45)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[11px] font-bold text-[#132A27] cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>+45°</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  resetRobotStartPose();
                  clearSelection();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[11px] font-bold text-[#132A27] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.sandbox.toolkit.resetRobot}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
