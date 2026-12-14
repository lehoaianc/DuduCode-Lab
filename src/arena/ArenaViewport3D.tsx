import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RobotAssembly, isWebGLAvailable, type ArenaRobotLiveState } from '../cad';
import { PART_CATALOG } from '../engine';
import { getTranslations } from '../i18n';
import { useSandboxStore } from '../store/sandboxStore';
import { useStudioStore } from '../store/studioStore';
import { playSynthCue } from '../utils/audioCue';
import { ArenaCanvas, type ArenaCanvasProps } from './ArenaCanvas';
import { ArenaElements3D, type ArenaGhostPreview } from './ArenaElements3D';
import { ArenaField3D } from './ArenaField3D';
import {
  ROBOT_CAD_SCALE,
  getRobotRotateHandleWorld,
  headingRadToThreeRotY,
  threeToWorld,
  worldTo3D,
} from './arena3DMath';
import {
  evaluatePlacement,
  getStackedDescendants,
  intersectRayBox3D,
  intersectRayHorizontalPlane,
  isFloorElement,
  pickElementByRay3D,
  resolveSupportTargetFromRay3D,
  type PlacementReason,
  type Ray3D,
} from './fieldPlacement';
import {
  FIELD_ELEMENT_CATALOG,
  clampFieldCoord,
  hitTestFieldElement,
  snapAngleRad,
  snapCoordinate,
} from './fieldTypes';

export type ArenaCameraPreset = 'iso3d' | 'top' | 'follow';

const CAMERA_PRESETS: Record<
  Exclude<ArenaCameraPreset, 'follow'>,
  {
    readonly position: readonly [number, number, number];
    readonly target: readonly [number, number, number];
  }
> = {
  iso3d: { position: [0, 5.05, 3.95], target: [0, -0.02, 0.18] },
  top: { position: [0, 7.15, 0.08], target: [0, 0, 0.08] },
};

function toRay3D(ray: THREE.Ray): Ray3D {
  return {
    origin: [ray.origin.x, ray.origin.y, ray.origin.z],
    direction: [ray.direction.x, ray.direction.y, ray.direction.z],
  };
}

function getCameraAspectScale(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  return aspect < 1.32 ? Math.min(1.13, 1.32 / Math.max(0.82, aspect)) : 1;
}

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

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ArenaWebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Gracefully handled by 2D canvas fallback
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

type DragMode =
  | { readonly kind: 'none' }
  | { readonly kind: 'robot_move'; readonly offsetX: number; readonly offsetY: number }
  | { readonly kind: 'robot_rotate' }
  | { readonly kind: 'element_move'; readonly elementId: string; readonly offsetX: number; readonly offsetY: number };

function ArenaCameraRig({
  preset,
  requestSeq,
  orbitEnabled,
  robot3D,
  onUserOrbit,
}: {
  preset: ArenaCameraPreset;
  requestSeq: number;
  orbitEnabled: boolean;
  robot3D: readonly [number, number, number];
  onUserOrbit: () => void;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size } = useThree();
  const startPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso3d.position));
  const startTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso3d.target));
  const goalPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso3d.position));
  const goalTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.iso3d.target));
  const followGoalPos = useRef(new THREE.Vector3());
  const followGoalTarget = useRef(new THREE.Vector3());
  const elapsedRef = useRef(0);
  const animatingRef = useRef(false);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current || size.width <= 0 || size.height <= 0) return;
    initializedRef.current = true;
    const scale = getCameraAspectScale(size.width, size.height);
    const spec = CAMERA_PRESETS.iso3d;
    camera.position.set(
      spec.position[0] * scale,
      spec.position[1] * scale,
      spec.position[2] * scale
    );
    if (controlsRef.current) {
      controlsRef.current.target.set(spec.target[0], spec.target[1], spec.target[2]);
      controlsRef.current.update();
    }
  }, [size.width, size.height, camera]);

  useEffect(() => {
    if (requestSeq === 0 || preset === 'follow') return;
    const spec = CAMERA_PRESETS[preset];
    const scale = getCameraAspectScale(size.width, size.height);
    startPosRef.current.copy(camera.position);
    if (controlsRef.current) {
      startTargetRef.current.copy(controlsRef.current.target);
    }
    goalPosRef.current.set(
      spec.position[0] * scale,
      spec.position[1] * scale,
      spec.position[2] * scale
    );
    goalTargetRef.current.set(spec.target[0], spec.target[1], spec.target[2]);
    elapsedRef.current = 0;
    animatingRef.current = true;
  }, [preset, requestSeq, camera, size.width, size.height]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const dt = Math.min(rawDelta, 0.05);

    if (preset === 'follow') {
      animatingRef.current = false;
      followGoalPos.current.set(robot3D[0], 2.75, robot3D[2] + 2.2);
      followGoalTarget.current.set(robot3D[0], 0.14, robot3D[2]);
      const alpha = 1 - Math.exp(-dt * 6);
      camera.position.lerp(followGoalPos.current, alpha);
      controls.target.lerp(followGoalTarget.current, alpha);
      controls.update();
      return;
    }

    if (!animatingRef.current) return;

    const duration = 0.42;
    elapsedRef.current = Math.min(duration, elapsedRef.current + dt);
    const t = elapsedRef.current / duration;
    const eased = 1 - Math.pow(1 - t, 3);

    camera.position.lerpVectors(startPosRef.current, goalPosRef.current, eased);
    controls.target.lerpVectors(startTargetRef.current, goalTargetRef.current, eased);
    controls.update();

    if (t >= 1) {
      camera.position.copy(goalPosRef.current);
      controls.target.copy(goalTargetRef.current);
      controls.update();
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      enableZoom
      minDistance={2.7}
      maxDistance={7.2}
      minPolarAngle={0.003}
      maxPolarAngle={0.76}
      minAzimuthAngle={-0.35}
      maxAzimuthAngle={0.35}
      target={[0, -0.02, 0.18]}
      onStart={() => {
        animatingRef.current = false;
        onUserOrbit();
      }}
    />
  );
}

export function ArenaViewport3D(props: ArenaCanvasProps) {
  const {
    world,
    robotConfig,
    simStatus,
    robotSnapshot,
    sensorReadings,
    objects,
    projectiles,
    ghostTrail,
    goalScores,
    layoutOverride,
    readOnly = false,
  } = props;

  const { locale, soundEnabled, visualFirstMode, emitVisualCue } = useStudioStore();
  const t = getTranslations(locale);

  const [webglReady] = useState<boolean>(() => isWebGLAvailable());
  const [cameraPreset, setCameraPreset] = useState<ArenaCameraPreset>('iso3d');
  const [isDragging, setIsDragging] = useState(false);
  const [hoverTarget, setHoverTarget] = useState<{
    readonly x: number;
    readonly y: number;
    readonly skipSnap: boolean;
  } | null>(null);
  const [dragStacked, setDragStacked] = useState(false);
  const [dragBlocked, setDragBlocked] = useState<{
    readonly x: number;
    readonly y: number;
    readonly radiusM: number;
    readonly reason: PlacementReason;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode>({ kind: 'none' });
  const downClientRef = useRef<{ x: number; y: number } | null>(null);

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

  // Safety listener in case pointer is released outside canvas
  useEffect(() => {
    const cancelDrag = () => {
      if (dragRef.current.kind !== 'none') {
        dragRef.current = { kind: 'none' };
        setIsDragging(false);
        setDragStacked(false);
        setDragBlocked(null);
      }
    };
    window.addEventListener('pointerup', cancelDrag);
    return () => window.removeEventListener('pointerup', cancelDrag);
  }, []);

  const robotLiveState: ArenaRobotLiveState = useMemo(
    () => ({
      speedMps: robotSnapshot.speedMps,
      intakeActive: robotSnapshot.intakeActive,
      clawClosed: robotSnapshot.clawClosed,
      isHolding: robotSnapshot.heldObjectId !== null,
      magnetLowered: robotSnapshot.magnetLowered,
      magnetActive: robotSnapshot.magnetActive,
      catapultReady: robotSnapshot.catapultReady,
      cargoMoving: robotSnapshot.cargoItems.some((c) => c.progress < 1),
      liftVisualCm: robotSnapshot.liftVisualCm,
    }),
    [
      robotSnapshot.speedMps,
      robotSnapshot.intakeActive,
      robotSnapshot.clawClosed,
      robotSnapshot.heldObjectId,
      robotSnapshot.magnetLowered,
      robotSnapshot.magnetActive,
      robotSnapshot.catapultReady,
      robotSnapshot.cargoItems,
      robotSnapshot.liftVisualCm,
    ]
  );

  const robot3D = worldTo3D(robotSnapshot.x, robotSnapshot.y, layout.widthM, layout.heightM);
  const robotRotY = headingRadToThreeRotY(robotSnapshot.headingRad);

  const toClampedWorld = (point: THREE.Vector3) => {
    const raw = threeToWorld(point.x, point.z, layout.widthM, layout.heightM);
    return {
      x: clampFieldCoord(raw.x, 0.05, layout.widthM),
      y: clampFieldCoord(raw.y, 0.05, layout.heightM),
    };
  };

  const resolvePlacementPointerTarget = (
    e: ThreeEvent<PointerEvent>,
    tool: NonNullable<typeof placementTool>
  ): { readonly x: number; readonly y: number; readonly skipSnap: boolean } | null => {
    const meta = FIELD_ELEMENT_CATALOG[tool];
    if (meta.category !== 'floor') {
      const ray = toRay3D(e.ray);
      const supportHit = resolveSupportTargetFromRay3D(ray, tool, meta.defaultRadiusM, layout, {
        pad: 0.014,
      });
      if (supportHit) {
        return { x: supportHit.x, y: supportHit.y, skipSnap: true };
      }
    }

    const raw = threeToWorld(e.point.x, e.point.z, layout.widthM, layout.heightM);
    if (
      raw.x < -0.15 ||
      raw.x > layout.widthM + 0.15 ||
      raw.y < -0.15 ||
      raw.y > layout.heightM + 0.15
    ) {
      return null;
    }
    return {
      x: clampFieldCoord(raw.x, 0.05, layout.widthM),
      y: clampFieldCoord(raw.y, 0.05, layout.heightM),
      skipSnap: false,
    };
  };

  const handleFloorPointerDown = (e: ThreeEvent<PointerEvent>) => {
    containerRef.current?.focus();
    if (!isEditable) return;

    if (e.button === 2 && placementTool) {
      e.stopPropagation();
      setPlacementTool(null);
      return;
    }

    if (e.button !== 0) return;

    if (placementTool) {
      const target = resolvePlacementPointerTarget(e, placementTool);
      if (!target) return;
      e.stopPropagation();
      const placed = addElement(placementTool, target.x, target.y, undefined, {
        skipSnap: target.skipSnap,
      });
      if (!placed) {
        playSynthCue('click', soundEnabled, visualFirstMode);
        emitVisualCue('#EF4444');
      }
      return;
    }

    const ray = toRay3D(e.ray);
    const pt = toClampedWorld(e.point);

    // 1. Robot rotation handle
    if (robotSelected) {
      const handleWorld = getRobotRotateHandleWorld(
        robotSnapshot.x,
        robotSnapshot.y,
        robotSnapshot.headingRad,
        robotConfig
      );
      const handlePlanePt =
        intersectRayHorizontalPlane(ray, 0.05, layout.widthM, layout.heightM) ?? pt;
      if (Math.hypot(handlePlanePt.x - handleWorld.x, handlePlanePt.y - handleWorld.y) <= 0.24) {
        e.stopPropagation();
        dragRef.current = { kind: 'robot_rotate' };
        setIsDragging(true);
        return;
      }
    }

    // 2. Compare 3D solid element ray pick vs 3D robot bounding box
    const hitbox = PART_CATALOG[robotConfig.chassis].hitbox;
    const robotRadius = Math.max(hitbox.widthM, hitbox.lengthM) / 2;
    const robotBoxDist = intersectRayBox3D(
      ray.origin[0] - robot3D[0],
      ray.origin[1],
      ray.origin[2] - robot3D[2],
      ray.direction[0],
      ray.direction[1],
      ray.direction[2],
      -(robotRadius + 0.05),
      robotRadius + 0.05,
      0,
      0.32,
      -(robotRadius + 0.05),
      robotRadius + 0.05
    );
    const hit3D = pickElementByRay3D(ray, layout, { pad: 0.02 });

    if (robotBoxDist !== null && (!hit3D || robotBoxDist <= hit3D.distance)) {
      e.stopPropagation();
      selectRobot(true);
      dragRef.current = {
        kind: 'robot_move',
        offsetX: robotSnapshot.x - pt.x,
        offsetY: robotSnapshot.y - pt.y,
      };
      setIsDragging(true);
      return;
    }

    if (hit3D) {
      e.stopPropagation();
      selectElement(hit3D.element.id);
      dragRef.current = {
        kind: 'element_move',
        elementId: hit3D.element.id,
        offsetX: hit3D.element.x - hit3D.hitWorld.x,
        offsetY: hit3D.element.y - hit3D.hitWorld.y,
      };
      setIsDragging(true);
      return;
    }

    // 3. Fallback 2D hit test for floor lines, color pads, and slip zones
    const hitFloorEl = hitTestFieldElement(layout, pt.x, pt.y);
    if (hitFloorEl) {
      e.stopPropagation();
      selectElement(hitFloorEl.id);
      dragRef.current = {
        kind: 'element_move',
        elementId: hitFloorEl.id,
        offsetX: hitFloorEl.x - pt.x,
        offsetY: hitFloorEl.y - pt.y,
      };
      setIsDragging(true);
      return;
    }

    // 4. Empty space: allow constrained camera tilt on drag; clearSelection on short click
    downClientRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleFloorPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (isEditable && placementTool) {
      setHoverTarget(resolvePlacementPointerTarget(e, placementTool));
    } else if (hoverTarget !== null) {
      setHoverTarget(null);
    }

    if (!isEditable) return;
    const drag = dragRef.current;
    if (drag.kind === 'none') return;

    e.stopPropagation();
    const pt = toClampedWorld(e.point);
    const ray = toRay3D(e.ray);

    if (drag.kind === 'robot_move') {
      const nx = snapCoordinate(pt.x + drag.offsetX, snapToGrid);
      const ny = snapCoordinate(pt.y + drag.offsetY, snapToGrid);
      const ok = setRobotStartPose(nx, ny);
      setDragStacked(false);
      if (ok) {
        setDragBlocked(null);
      } else {
        const hb = PART_CATALOG[robotConfig.chassis].hitbox;
        setDragBlocked({
          x: nx,
          y: ny,
          radiusM: Math.max(hb.widthM, hb.lengthM) / 2,
          reason: 'blocked_overlap',
        });
      }
    } else if (drag.kind === 'robot_rotate') {
      const rawAngle = Math.atan2(pt.y - robotSnapshot.y, pt.x - robotSnapshot.x);
      const snappedAngle = snapAngleRad(rawAngle, snapToGrid, 15);
      setRobotStartPose(robotSnapshot.x, robotSnapshot.y, snappedAngle);
      setDragStacked(false);
      setDragBlocked(null);
    } else if (drag.kind === 'element_move') {
      const draggedEl = layout.elements.find((item) => item.id === drag.elementId);
      if (!draggedEl) return;
      const descendants = getStackedDescendants(layout.elements, drag.elementId);
      const ignoreIds = [drag.elementId, ...descendants];

      const evaluateDragReason = (tx: number, ty: number): PlacementReason => {
        const evalCheck = evaluatePlacement(
          {
            type: draggedEl.type,
            x: tx,
            y: ty,
            rotationRad: draggedEl.rotationRad,
            tier: draggedEl.tier,
            widthM: draggedEl.widthM,
            heightM: draggedEl.heightM,
            radiusM: draggedEl.radiusM,
          },
          layout,
          robotConfig,
          { ignoreIds }
        );
        return evalCheck.valid ? 'blocked_max_height' : evalCheck.reason;
      };

      const radius = Math.max(draggedEl.radiusM, draggedEl.widthM / 2, draggedEl.heightM / 2);

      // Priority: 3D ray picking against potential stackable supports (ignoring dragged subtree)
      if (!isFloorElement(draggedEl.type)) {
        const supportTarget = resolveSupportTargetFromRay3D(
          ray,
          draggedEl.type,
          draggedEl.radiusM,
          layout,
          { ignoreIds, pad: 0.015 }
        );
        if (supportTarget) {
          if (supportTarget.stackable) {
            const ok = updateElement(drag.elementId, {
              x: supportTarget.x,
              y: supportTarget.y,
            });
            if (ok) {
              setDragBlocked(null);
              setDragStacked(true);
            } else {
              setDragStacked(false);
              setDragBlocked({
                x: supportTarget.x,
                y: supportTarget.y,
                radiusM: radius,
                reason: evaluateDragReason(supportTarget.x, supportTarget.y),
              });
            }
            return;
          }

          setDragStacked(false);
          setDragBlocked({
            x: supportTarget.x,
            y: supportTarget.y,
            radiusM: radius,
            reason: 'blocked_overlap',
          });
          return;
        }
      }

      const nx = snapCoordinate(pt.x + drag.offsetX, snapToGrid);
      const ny = snapCoordinate(pt.y + drag.offsetY, snapToGrid);
      const ok = updateElement(drag.elementId, { x: nx, y: ny });
      if (ok) {
        const updated = useSandboxStore
          .getState()
          .layout.elements.find((item) => item.id === drag.elementId);
        setDragStacked(Boolean(updated?.supportId));
        setDragBlocked(null);
      } else {
        setDragStacked(false);
        setDragBlocked({
          x: nx,
          y: ny,
          radiusM: radius,
          reason: evaluateDragReason(nx, ny),
        });
      }
    }
  };

  const handleFloorPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (dragRef.current.kind !== 'none') {
      e.stopPropagation();
      dragRef.current = { kind: 'none' };
      setIsDragging(false);
      setDragStacked(false);
      setDragBlocked(null);
      downClientRef.current = null;
      return;
    }
    if (downClientRef.current && isEditable && !placementTool) {
      const dist = Math.hypot(
        e.clientX - downClientRef.current.x,
        e.clientY - downClientRef.current.y
      );
      if (dist < 5) {
        clearSelection();
      }
    }
    downClientRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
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

  const handleKeyUp = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (simStatus === 'running') {
      const norm = normalizeDomKey(e.key);
      if (TELEOP_KEYS.has(norm)) {
        world.setKeyState(norm, false);
      }
    }
  };

  const hoverGhost: ArenaGhostPreview | null = useMemo(() => {
    if (!isEditable || !placementTool || !hoverTarget) return null;
    const meta = FIELD_ELEMENT_CATALOG[placementTool];
    const sx = hoverTarget.skipSnap
      ? Math.round(hoverTarget.x * 1000) / 1000
      : snapCoordinate(hoverTarget.x, snapToGrid);
    const sy = hoverTarget.skipSnap
      ? Math.round(hoverTarget.y * 1000) / 1000
      : snapCoordinate(hoverTarget.y, snapToGrid);
    const rot = meta.supportsRotation ? placementRotationRad : 0;
    const evalRes = evaluatePlacement(
      {
        type: placementTool,
        x: sx,
        y: sy,
        rotationRad: rot,
        tier: placementTier,
        widthM: meta.defaultWidthM,
        heightM: meta.defaultHeightM,
        radiusM: meta.defaultRadiusM,
      },
      layout,
      robotConfig
    );
    return {
      type: placementTool,
      x: evalRes.x,
      y: evalRes.y,
      baseY: evalRes.baseY,
      rotationRad: rot,
      color: placementColor,
      tier: placementTier,
      valid: evalRes.valid,
      reason: evalRes.reason,
    };
  }, [
    isEditable,
    placementTool,
    hoverTarget,
    snapToGrid,
    placementRotationRad,
    placementTier,
    placementColor,
    layout,
    robotConfig,
  ]);

  if (!webglReady) {
    return <ArenaCanvas {...props} />;
  }

  const reasonText = (reason: PlacementReason): string => {
    switch (reason) {
      case 'stacked':
        return t.sandbox.placement.stackReady;
      case 'blocked_robot':
        return t.sandbox.placement.blockedRobot;
      case 'blocked_max_height':
        return t.sandbox.placement.blockedMaxHeight;
      case 'blocked_bounds':
        return t.sandbox.placement.blockedBounds;
      case 'blocked_overlap':
        return t.sandbox.placement.blockedOverlap;
      default:
        return '';
    }
  };

  const activeFeedback = dragBlocked
    ? { text: reasonText(dragBlocked.reason), tone: 'blocked' as const }
    : dragStacked
      ? { text: reasonText('stacked'), tone: 'stack' as const }
      : hoverGhost && !hoverGhost.valid
        ? { text: reasonText(hoverGhost.reason), tone: 'blocked' as const }
        : hoverGhost && hoverGhost.reason === 'stacked'
          ? { text: reasonText('stacked'), tone: 'stack' as const }
          : placementTool
            ? {
                text: `${t.sandbox.placeHint} (${
                  FIELD_ELEMENT_CATALOG[placementTool].supportsRotation
                    ? `${t.sandbox.rotateHint} • `
                    : ''
                }Esc)`,
                tone: 'normal' as const,
              }
            : null;

  const cursorClass = !isEditable
    ? 'cursor-default'
    : placementTool
      ? 'cursor-crosshair'
      : isDragging
        ? 'cursor-grabbing'
        : 'cursor-grab';

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      aria-label={t.sandbox.canvasAriaLabel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onContextMenu={(e) => {
        if (isEditable && placementTool) {
          e.preventDefault();
          setPlacementTool(null);
        }
      }}
      className={`relative flex-1 min-h-[360px] lg:min-h-0 w-full bg-[#40555A] overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E] ${cursorClass}`}
    >
      <div className="absolute inset-0">
        <ArenaWebGLErrorBoundary fallback={<ArenaCanvas {...props} />}>
          <Canvas
            shadows="percentage"
            dpr={[1, 2]}
            gl={{
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
          >
          <PerspectiveCamera
            makeDefault
            position={[0, 5.05, 3.95]}
            fov={34}
            near={0.1}
            far={45}
          />

          <ArenaField3D layout={layout} isEditable={isEditable} />

          {/* Live 3D CAD Robot Assembly */}
          <group
            position={[robot3D[0], 0, robot3D[2]]}
            rotation={[0, robotRotY, 0]}
            scale={[ROBOT_CAD_SCALE, ROBOT_CAD_SCALE, ROBOT_CAD_SCALE]}
          >
            <RobotAssembly
              configOverride={robotConfig}
              liveState={robotLiveState}
              disableIdleBreath
              disablePulseRing
              disableSnap
            />
          </group>

          <ArenaElements3D
            layout={layout}
            robotConfig={robotConfig}
            robotSnapshot={robotSnapshot}
            sensorReadings={sensorReadings}
            objects={objects}
            projectiles={projectiles}
            ghostTrail={ghostTrail}
            goalScores={goalScores}
            showTrail={showTrail}
            isEditable={isEditable}
            selectedElementId={isEditable ? selectedElementId : null}
            robotSelected={isEditable && robotSelected}
            hoverGhost={isEditable ? hoverGhost : null}
            dragBlockedPos={isEditable ? dragBlocked : null}
          />

          {/* Invisible Ground Raycast Plane for Placement & Dragging */}
          <mesh
            position={[0, 0.002, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerDown={handleFloorPointerDown}
            onPointerMove={handleFloorPointerMove}
            onPointerUp={handleFloorPointerUp}
            onPointerLeave={() => setHoverTarget(null)}
          >
            <planeGeometry args={[12, 12]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          <ArenaCameraRig
            preset={cameraPreset}
            requestSeq={0}
            orbitEnabled={!isDragging && (!isEditable || !placementTool)}
            robot3D={robot3D}
            onUserOrbit={() => {
              if (cameraPreset === 'follow') setCameraPreset('iso3d');
            }}
          />
          </Canvas>
        </ArenaWebGLErrorBoundary>
      </div>

      {/* Subtle Optical Vignette Matching 3D CAD Studio Viewport */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(19, 42, 39, 0) 70%, rgba(19, 42, 39, 0.055) 100%)',
        }}
      />

      {/* Placement / Stacking / Blocked Toast while Actively Editing */}
      {activeFeedback && (
        <div
          className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full text-white font-code text-[11px] font-semibold shadow-sm whitespace-nowrap ${
            activeFeedback.tone === 'blocked'
              ? 'bg-[#DC2626]/95'
              : activeFeedback.tone === 'stack'
                ? 'bg-[#059669]/95'
                : 'bg-[#132A27]/90'
          }`}
        >
          {activeFeedback.text}
        </div>
      )}
    </div>
  );
}
