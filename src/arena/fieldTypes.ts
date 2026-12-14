import type {
  ArenaConfig,
  ArenaObject,
  ColorZone,
  FloorLinePath,
  GoalZone,
  Obstacle,
  RobotPose2D,
  SurfaceZone,
} from '../engine';

export const FIELD_WIDTH_M = 3.6;
export const FIELD_HEIGHT_M = 3.6;
export const FIELD_TILE_M = 0.6;
export const FIELD_SNAP_STEP_M = 0.15;

export type FieldElementCategory = 'pieces' | 'obstacles' | 'floor' | 'goals';

export type FieldElementType =
  | 'game_ball'
  | 'game_cube'
  | 'metal_cube'
  | 'heavy_crate'
  | 'wall'
  | 'low_barrier'
  | 'line_straight'
  | 'line_curve'
  | 'color_pad'
  | 'slip_zone'
  | 'elevated_goal'
  | 'catapult_basket';

export type ElementColor = 'red' | 'blue' | 'yellow';
export const ELEMENT_COLORS: readonly ElementColor[] = ['red', 'blue', 'yellow'];

export interface FieldElement {
  readonly id: string;
  readonly type: FieldElementType;
  readonly x: number;
  readonly y: number;
  readonly baseY: number;
  readonly supportId?: string | null;
  readonly rotationRad: number;
  readonly color: ElementColor;
  readonly tier: 1 | 2;
  readonly widthM: number;
  readonly heightM: number;
  readonly radiusM: number;
}

export interface FieldLayout {
  readonly widthM: number;
  readonly heightM: number;
  readonly startPose: RobotPose2D;
  readonly elements: readonly FieldElement[];
}

export interface FieldElementCatalogMeta {
  readonly type: FieldElementType;
  readonly category: FieldElementCategory;
  readonly defaultWidthM: number;
  readonly defaultHeightM: number;
  readonly defaultRadiusM: number;
  readonly defaultColor: ElementColor;
  readonly defaultTier: 1 | 2;
  readonly supportsColor: boolean;
  readonly supportsTier: boolean;
  readonly supportsRotation: boolean;
}

export const FIELD_ELEMENT_CATALOG: Readonly<Record<FieldElementType, FieldElementCatalogMeta>> = {
  game_ball: {
    type: 'game_ball',
    category: 'pieces',
    defaultWidthM: 0.096,
    defaultHeightM: 0.096,
    defaultRadiusM: 0.048,
    defaultColor: 'red',
    defaultTier: 1,
    supportsColor: true,
    supportsTier: false,
    supportsRotation: false,
  },
  game_cube: {
    type: 'game_cube',
    category: 'pieces',
    defaultWidthM: 0.092,
    defaultHeightM: 0.092,
    defaultRadiusM: 0.046,
    defaultColor: 'yellow',
    defaultTier: 1,
    supportsColor: true,
    supportsTier: false,
    supportsRotation: false,
  },
  metal_cube: {
    type: 'metal_cube',
    category: 'pieces',
    defaultWidthM: 0.116,
    defaultHeightM: 0.116,
    defaultRadiusM: 0.058,
    defaultColor: 'blue',
    defaultTier: 1,
    supportsColor: true,
    supportsTier: false,
    supportsRotation: false,
  },
  heavy_crate: {
    type: 'heavy_crate',
    category: 'pieces',
    defaultWidthM: 0.25,
    defaultHeightM: 0.25,
    defaultRadiusM: 0.125,
    defaultColor: 'yellow',
    defaultTier: 1,
    supportsColor: false,
    supportsTier: false,
    supportsRotation: false,
  },
  wall: {
    type: 'wall',
    category: 'obstacles',
    defaultWidthM: 0.6,
    defaultHeightM: 0.12,
    defaultRadiusM: 0,
    defaultColor: 'blue',
    defaultTier: 1,
    supportsColor: false,
    supportsTier: false,
    supportsRotation: true,
  },
  low_barrier: {
    type: 'low_barrier',
    category: 'obstacles',
    defaultWidthM: 0.6,
    defaultHeightM: 0.1,
    defaultRadiusM: 0,
    defaultColor: 'yellow',
    defaultTier: 1,
    supportsColor: false,
    supportsTier: false,
    supportsRotation: true,
  },
  line_straight: {
    type: 'line_straight',
    category: 'floor',
    defaultWidthM: 0.6,
    defaultHeightM: 0.06,
    defaultRadiusM: 0,
    defaultColor: 'blue',
    defaultTier: 1,
    supportsColor: false,
    supportsTier: false,
    supportsRotation: true,
  },
  line_curve: {
    type: 'line_curve',
    category: 'floor',
    defaultWidthM: 0.6,
    defaultHeightM: 0.6,
    defaultRadiusM: 0.6,
    defaultColor: 'blue',
    defaultTier: 1,
    supportsColor: false,
    supportsTier: false,
    supportsRotation: true,
  },
  color_pad: {
    type: 'color_pad',
    category: 'floor',
    defaultWidthM: 0.52,
    defaultHeightM: 0.52,
    defaultRadiusM: 0,
    defaultColor: 'yellow',
    defaultTier: 1,
    supportsColor: true,
    supportsTier: false,
    supportsRotation: false,
  },
  slip_zone: {
    type: 'slip_zone',
    category: 'floor',
    defaultWidthM: 0.6,
    defaultHeightM: 0.6,
    defaultRadiusM: 0,
    defaultColor: 'blue',
    defaultTier: 1,
    supportsColor: false,
    supportsTier: false,
    supportsRotation: false,
  },
  elevated_goal: {
    type: 'elevated_goal',
    category: 'goals',
    defaultWidthM: 0.44,
    defaultHeightM: 0.44,
    defaultRadiusM: 0,
    defaultColor: 'blue',
    defaultTier: 1,
    supportsColor: true,
    supportsTier: true,
    supportsRotation: false,
  },
  catapult_basket: {
    type: 'catapult_basket',
    category: 'goals',
    defaultWidthM: 0.48,
    defaultHeightM: 0.48,
    defaultRadiusM: 0.24,
    defaultColor: 'red',
    defaultTier: 1,
    supportsColor: true,
    supportsTier: false,
    supportsRotation: false,
  },
};

export const FIELD_CATEGORIES: readonly FieldElementCategory[] = [
  'pieces',
  'obstacles',
  'floor',
  'goals',
];

export const DEFAULT_ROBOT_START_POSE: RobotPose2D = {
  position: { x: 0.9, y: 1.8 },
  headingRad: 0,
};

export function createEmptyFieldLayout(): FieldLayout {
  return {
    widthM: FIELD_WIDTH_M,
    heightM: FIELD_HEIGHT_M,
    startPose: {
      position: { ...DEFAULT_ROBOT_START_POSE.position },
      headingRad: DEFAULT_ROBOT_START_POSE.headingRad,
    },
    elements: [],
  };
}

let elementSeq = 0;

export function generateElementId(type: FieldElementType): string {
  elementSeq += 1;
  return `${type}_${Date.now().toString(36)}_${elementSeq}`;
}

export function clampFieldCoord(val: number, margin = 0.08, max = FIELD_WIDTH_M): number {
  return Math.max(margin, Math.min(max - margin, val));
}

export function snapCoordinate(val: number, enabled: boolean, step = FIELD_SNAP_STEP_M): number {
  if (!enabled) return Math.round(val * 1000) / 1000;
  return Math.round(Math.round(val / step) * step * 10000) / 10000;
}

export function snapAngleRad(rad: number, enabled: boolean, stepDeg = 15): number {
  if (!enabled) return rad;
  const stepRad = (stepDeg * Math.PI) / 180;
  return Math.round(rad / stepRad) * stepRad;
}

export function createFieldElement(
  type: FieldElementType,
  x: number,
  y: number,
  overrides: Partial<Omit<FieldElement, 'id' | 'type'>> = {}
): FieldElement {
  const meta = FIELD_ELEMENT_CATALOG[type];
  const margin = Math.max(meta.defaultRadiusM, 0.08);
  return {
    id: generateElementId(type),
    type,
    x: clampFieldCoord(overrides.x ?? x, margin),
    y: clampFieldCoord(overrides.y ?? y, margin),
    baseY: overrides.baseY ?? 0,
    supportId: overrides.supportId ?? null,
    rotationRad: meta.supportsRotation ? (overrides.rotationRad ?? 0) : 0,
    color: overrides.color ?? meta.defaultColor,
    tier: overrides.tier ?? meta.defaultTier,
    widthM: overrides.widthM ?? meta.defaultWidthM,
    heightM: overrides.heightM ?? meta.defaultHeightM,
    radiusM: overrides.radiusM ?? meta.defaultRadiusM,
  };
}

export function compileFieldToArenaConfig(
  layout: FieldLayout,
  options: { readonly infiniteBattery?: boolean } = {}
): ArenaConfig {
  const obstacles: Obstacle[] = [];
  const surfaceZones: SurfaceZone[] = [];
  const colorZones: ColorZone[] = [];
  const linePaths: FloorLinePath[] = [];
  const goalZones: GoalZone[] = [];
  const objects: ArenaObject[] = [];

  const byId = new Map(layout.elements.map((el) => [el.id, el]));

  const resolveSupportMeta = (el: FieldElement) => {
    if (!el.supportId) return { elevationLevel: 0, scoredGoalId: null as string | null };
    const sup = byId.get(el.supportId);
    if (!sup) return { elevationLevel: 0, scoredGoalId: null as string | null };
    if (sup.type === 'elevated_goal') {
      return { elevationLevel: sup.tier, scoredGoalId: sup.id };
    }
    if (sup.type === 'catapult_basket') {
      return { elevationLevel: 0, scoredGoalId: sup.id };
    }
    return { elevationLevel: 0, scoredGoalId: null as string | null };
  };

  for (const el of layout.elements) {
    switch (el.type) {
      case 'game_ball': {
        const supMeta = resolveSupportMeta(el);
        objects.push({
          id: el.id,
          kind: 'ball',
          x: el.x,
          y: el.y,
          baseY: el.baseY ?? 0,
          radiusM: el.radiusM,
          color: el.color,
          elevationLevel: supMeta.elevationLevel,
          scoredGoalId: supMeta.scoredGoalId,
        });
        break;
      }
      case 'game_cube': {
        const supMeta = resolveSupportMeta(el);
        objects.push({
          id: el.id,
          kind: 'game_cube',
          x: el.x,
          y: el.y,
          baseY: el.baseY ?? 0,
          radiusM: el.radiusM,
          color: el.color,
          elevationLevel: supMeta.elevationLevel,
          scoredGoalId: supMeta.scoredGoalId,
        });
        break;
      }
      case 'metal_cube': {
        const supMeta = resolveSupportMeta(el);
        objects.push({
          id: el.id,
          kind: 'metal_cube',
          x: el.x,
          y: el.y,
          baseY: el.baseY ?? 0,
          radiusM: el.radiusM,
          color: el.color,
          elevationLevel: supMeta.elevationLevel,
          scoredGoalId: supMeta.scoredGoalId,
        });
        break;
      }
      case 'heavy_crate':
        objects.push({
          id: el.id,
          kind: 'heavy_crate',
          x: el.x,
          y: el.y,
          baseY: el.baseY ?? 0,
          radiusM: el.radiusM,
          color: el.color,
        });
        break;
      case 'wall':
        obstacles.push({
          id: el.id,
          kind: 'wall',
          x: el.x,
          y: el.y,
          widthM: el.widthM,
          heightM: el.heightM,
          rotationRad: el.rotationRad,
        });
        break;
      case 'low_barrier':
        obstacles.push({
          id: el.id,
          kind: 'low_barrier',
          x: el.x,
          y: el.y,
          widthM: el.widthM,
          heightM: el.heightM,
          rotationRad: el.rotationRad,
        });
        break;
      case 'line_straight':
        linePaths.push({
          id: el.id,
          kind: 'straight',
          x: el.x,
          y: el.y,
          lengthM: el.widthM,
          widthM: el.heightM,
          rotationRad: el.rotationRad,
        });
        break;
      case 'line_curve':
        linePaths.push({
          id: el.id,
          kind: 'curve90',
          x: el.x,
          y: el.y,
          radiusM: el.radiusM,
          widthM: 0.06,
          rotationRad: el.rotationRad,
        });
        break;
      case 'color_pad':
        colorZones.push({
          x: el.x,
          y: el.y,
          widthM: el.widthM,
          heightM: el.heightM,
          color: el.color,
        });
        break;
      case 'slip_zone':
        surfaceZones.push({
          kind: 'ice',
          x: el.x,
          y: el.y,
          widthM: el.widthM,
          heightM: el.heightM,
        });
        break;
      case 'elevated_goal': {
        const deckHeightM = el.tier === 2 ? 0.34 : 0.18;
        const levelRequired: 1 | 2 = (el.baseY ?? 0) >= 0.15 ? 2 : el.tier;
        goalZones.push({
          id: el.id,
          kind: 'elevated_goal',
          x: el.x,
          y: el.y,
          widthM: el.widthM,
          heightM: el.heightM,
          baseY: el.baseY,
          deckHeightM,
          levelRequired,
          color: 'any',
        });
        break;
      }
      case 'catapult_basket':
        goalZones.push({
          id: el.id,
          kind: 'catapult_basket',
          x: el.x,
          y: el.y,
          widthM: el.widthM,
          heightM: el.heightM,
          radiusM: el.radiusM,
          baseY: el.baseY,
          levelRequired: 0,
          color: 'any',
        });
        break;
    }
  }

  return {
    widthM: layout.widthM,
    heightM: layout.heightM,
    startPose: layout.startPose,
    obstacles,
    surfaceZones,
    colorZones,
    linePaths,
    goalZones,
    objects,
    infiniteBattery: options.infiniteBattery ?? true,
  };
}

function pointInRotatedBox(
  px: number,
  py: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rot: number,
  pad = 0.04
): boolean {
  const dx = px - cx;
  const dy = py - cy;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= w / 2 + pad && Math.abs(ly) <= h / 2 + pad;
}

const HIT_PRIORITY: Readonly<Record<FieldElementCategory, number>> = {
  pieces: 0,
  obstacles: 1,
  goals: 2,
  floor: 3,
};

export function hitTestFieldElement(
  layout: FieldLayout,
  wx: number,
  wy: number
): FieldElement | null {
  const sorted = [...layout.elements].sort((a, b) => {
    const catA = FIELD_ELEMENT_CATALOG[a.type].category;
    const catB = FIELD_ELEMENT_CATALOG[b.type].category;
    if (HIT_PRIORITY[catA] !== HIT_PRIORITY[catB]) {
      return HIT_PRIORITY[catA] - HIT_PRIORITY[catB];
    }
    return (b.baseY ?? 0) - (a.baseY ?? 0);
  });

  for (const el of sorted) {
    if (
      el.type === 'game_ball' ||
      el.type === 'game_cube' ||
      el.type === 'metal_cube' ||
      el.type === 'heavy_crate'
    ) {
      if (Math.hypot(wx - el.x, wy - el.y) <= el.radiusM + 0.05) {
        return el;
      }
      continue;
    }
    if (el.type === 'catapult_basket') {
      if (Math.hypot(wx - el.x, wy - el.y) <= el.radiusM + 0.04) {
        return el;
      }
      continue;
    }
    if (el.type === 'line_curve') {
      const dx = wx - el.x;
      const dy = wy - el.y;
      const cos = Math.cos(-el.rotationRad);
      const sin = Math.sin(-el.rotationRad);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const r = el.radiusM;
      const arcCx = -r / 2;
      const arcCy = -r / 2;
      const adx = lx - arcCx;
      const ady = ly - arcCy;
      if (adx >= -0.08 && ady >= -0.08 && Math.abs(Math.hypot(adx, ady) - r) <= 0.09) {
        return el;
      }
      continue;
    }
    if (pointInRotatedBox(wx, wy, el.x, el.y, el.widthM, el.heightM, el.rotationRad, 0.04)) {
      return el;
    }
  }
  return null;
}
