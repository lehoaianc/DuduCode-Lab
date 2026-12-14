import { useEffect, useRef, useState } from 'react';
import {
  PART_CATALOG,
  type ArenaObject,
  type GhostWaypoint,
  type Physics2DWorld,
  type ProjectileSnapshot,
  type RobotConfig,
  type RobotSnapshot,
  type SensorReadingsSnapshot,
} from '../engine';
import { getTranslations } from '../i18n';
import { useSandboxStore } from '../store/sandboxStore';
import { useStudioStore } from '../store/studioStore';
import {
  canvasToWorld,
  computeArenaTransform,
  getRobotRotateHandleWorldPos,
  renderArenaFrame,
  type ArenaTransform,
} from './arenaRenderer';
import {
  FIELD_ELEMENT_CATALOG,
  clampFieldCoord,
  hitTestFieldElement,
  snapAngleRad,
  snapCoordinate,
  type FieldLayout,
} from './fieldTypes';

export interface ArenaCanvasProps {
  readonly world: Physics2DWorld;
  readonly robotConfig: RobotConfig;
  readonly simStatus: 'idle' | 'running' | 'paused' | 'completed' | 'error';
  readonly robotSnapshot: RobotSnapshot;
  readonly sensorReadings: SensorReadingsSnapshot;
  readonly objects: readonly ArenaObject[];
  readonly projectiles: readonly ProjectileSnapshot[];
  readonly ghostTrail: readonly GhostWaypoint[];
  readonly goalScores: Readonly<Record<string, number>>;
  readonly animTimeSec: number;
  readonly layoutOverride?: FieldLayout;
  readonly readOnly?: boolean;
}

type DragMode =
  | { readonly kind: 'none' }
  | { readonly kind: 'robot_move'; readonly offsetX: number; readonly offsetY: number }
  | { readonly kind: 'robot_rotate' }
  | { readonly kind: 'element_move'; readonly elementId: string; readonly offsetX: number; readonly offsetY: number };

const TELEOP_KEYS = new Set([
  'W',
  'A',
  'S',
  'D',
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
  'SPACE',
  'E',
  'Q',
  'R',
]);

function normalizeDomKey(rawKey: string): string {
  if (rawKey === ' ') return 'SPACE';
  if (rawKey === 'ArrowUp') return 'UP';
  if (rawKey === 'ArrowDown') return 'DOWN';
  if (rawKey === 'ArrowLeft') return 'LEFT';
  if (rawKey === 'ArrowRight') return 'RIGHT';
  return rawKey.toUpperCase();
}

export function ArenaCanvas({
  world,
  robotConfig,
  simStatus,
  robotSnapshot,
  sensorReadings,
  objects,
  projectiles,
  ghostTrail,
  goalScores,
  animTimeSec,
  layoutOverride,
  readOnly = false,
}: ArenaCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const transformRef = useRef<ArenaTransform | null>(null);
  const dragRef = useRef<DragMode>({ kind: 'none' });

  const [sizePx, setSizePx] = useState(480);
  const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number } | null>(null);

  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);

  const {
    layout: sandboxLayout,
    selectedElementId,
    robotSelected,
    placementTool,
    placementColor,
    placementTier,
    placementRotationRad,
    snapToGrid,
    showTrail,
    addElement,
    updateElement,
    removeElement,
    setRobotStartPose,
    selectElement,
    selectRobot,
    clearSelection,
    setPlacementTool,
    rotatePlacement,
  } = useSandboxStore();

  const layout = layoutOverride ?? sandboxLayout;
  const isEditable = !readOnly && simStatus === 'idle';

  // ResizeObserver for crisp square field scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const next = Math.max(260, Math.floor(Math.min(rect.width, rect.height)));
      if (next > 0) setSizePx(next);
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Draw 2D Arena frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    canvas.width = Math.round(sizePx * dpr);
    canvas.height = Math.round(sizePx * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hoverGhost =
      isEditable && placementTool && hoverWorld
        ? {
            type: placementTool,
            x: snapCoordinate(hoverWorld.x, snapToGrid),
            y: snapCoordinate(hoverWorld.y, snapToGrid),
            rotationRad: placementRotationRad,
            color: placementColor,
            tier: placementTier,
          }
        : null;

    transformRef.current = renderArenaFrame(ctx, sizePx, {
      layout,
      robotConfig,
      robotSnapshot,
      sensorReadings,
      objects,
      projectiles,
      ghostTrail,
      goalScores,
      showTrail,
      isEditable,
      selectedElementId: isEditable ? selectedElementId : null,
      robotSelected: isEditable && robotSelected,
      hoverGhost: readOnly ? null : hoverGhost,
      animTimeSec,
    });
  }, [
    sizePx,
    layout,
    robotConfig,
    robotSnapshot,
    sensorReadings,
    objects,
    projectiles,
    ghostTrail,
    goalScores,
    showTrail,
    isEditable,
    selectedElementId,
    robotSelected,
    placementTool,
    placementColor,
    placementTier,
    placementRotationRad,
    snapToGrid,
    hoverWorld,
    animTimeSec,
  ]);

  const eventToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const tx =
      transformRef.current ?? computeArenaTransform(sizePx, layout.widthM, layout.heightM);
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const worldPos = canvasToWorld(tx, px, py);
    return {
      x: clampFieldCoord(worldPos.x, 0.05, layout.widthM),
      y: clampFieldCoord(worldPos.y, 0.05, layout.heightM),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.focus();
    if (!isEditable) return;

    if (e.button === 2) {
      e.preventDefault();
      setPlacementTool(null);
      return;
    }

    const pt = eventToWorld(e.clientX, e.clientY);
    if (!pt) return;

    if (placementTool) {
      addElement(placementTool, pt.x, pt.y);
      return;
    }

    // 1. Check robot rotate handle when robot is selected
    if (robotSelected) {
      const handlePos = getRobotRotateHandleWorldPos(
        robotSnapshot.x,
        robotSnapshot.y,
        robotSnapshot.headingRad,
        robotConfig
      );
      if (Math.hypot(pt.x - handlePos.x, pt.y - handlePos.y) <= 0.16) {
        dragRef.current = { kind: 'robot_rotate' };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 2. Check robot body click
    const hitbox = PART_CATALOG[robotConfig.chassis].hitbox;
    const robotRadius = Math.max(hitbox.widthM, hitbox.lengthM) / 2;
    if (Math.hypot(pt.x - robotSnapshot.x, pt.y - robotSnapshot.y) <= robotRadius + 0.06) {
      selectRobot(true);
      dragRef.current = {
        kind: 'robot_move',
        offsetX: robotSnapshot.x - pt.x,
        offsetY: robotSnapshot.y - pt.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // 3. Check field elements
    const hitEl = hitTestFieldElement(layout, pt.x, pt.y);
    if (hitEl) {
      selectElement(hitEl.id);
      dragRef.current = {
        kind: 'element_move',
        elementId: hitEl.id,
        offsetX: hitEl.x - pt.x,
        offsetY: hitEl.y - pt.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    clearSelection();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = eventToWorld(e.clientX, e.clientY);
    if (!pt) return;
    setHoverWorld(pt);

    if (!isEditable) return;
    const drag = dragRef.current;
    if (drag.kind === 'none') return;

    if (drag.kind === 'robot_move') {
      const nx = snapCoordinate(pt.x + drag.offsetX, snapToGrid);
      const ny = snapCoordinate(pt.y + drag.offsetY, snapToGrid);
      setRobotStartPose(nx, ny);
    } else if (drag.kind === 'robot_rotate') {
      const rawAngle = Math.atan2(pt.y - robotSnapshot.y, pt.x - robotSnapshot.x);
      const snappedAngle = snapAngleRad(rawAngle, snapToGrid, 15);
      setRobotStartPose(robotSnapshot.x, robotSnapshot.y, snappedAngle);
    } else if (drag.kind === 'element_move') {
      const nx = snapCoordinate(pt.x + drag.offsetX, snapToGrid);
      const ny = snapCoordinate(pt.y + drag.offsetY, snapToGrid);
      updateElement(drag.elementId, { x: nx, y: ny });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.kind !== 'none') {
      dragRef.current = { kind: 'none' };
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (simStatus === 'running') {
      const norm = normalizeDomKey(e.key);
      if (TELEOP_KEYS.has(norm)) {
        e.preventDefault();
        world.setKeyState(norm, true);
      }
      return;
    }

    if (!isEditable) return;
    if (e.key === 'Escape') {
      setPlacementTool(null);
      clearSelection();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      rotatePlacement(45);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
      e.preventDefault();
      removeElement(selectedElementId);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (simStatus === 'running') {
      const norm = normalizeDomKey(e.key);
      if (TELEOP_KEYS.has(norm)) {
        world.setKeyState(norm, false);
      }
    }
  };

  const cursorClass = !isEditable
    ? 'cursor-default'
    : placementTool
      ? 'cursor-crosshair'
      : 'cursor-grab active:cursor-grabbing';

  const placementHint = placementTool
    ? `${t.sandbox.placeHint} (${
        FIELD_ELEMENT_CATALOG[placementTool].supportsRotation ? `${t.sandbox.rotateHint} • ` : ''
      }Esc)`
    : null;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-[280px] flex items-center justify-center p-2 bg-[#C6DBD5]/55 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label={t.sandbox.canvasAriaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => setHoverWorld(null)}
        onContextMenu={(e) => {
          if (isEditable && placementTool) {
            e.preventDefault();
            setPlacementTool(null);
          }
        }}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
        className={`rounded-xl shadow-[0_8px_24px_-8px_rgba(19,42,39,0.28)] outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${cursorClass}`}
      />

      {placementHint && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#132A27]/90 text-white font-code text-[11px] font-semibold shadow-sm whitespace-nowrap">
          {placementHint}
        </div>
      )}
    </div>
  );
}
