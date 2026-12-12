import { PART_CATALOG, type RobotConfig } from '../engine';
import {
  FIELD_ELEMENT_CATALOG,
  snapCoordinate,
  type FieldElement,
  type FieldElementType,
  type FieldLayout,
} from './fieldTypes';

export const MAX_STACK_DEPTH = 3;
export const MAX_STACK_HEIGHT_M = 1.15;
const SEAM_TOLERANCE_M = -0.004;

export type PlacementReason =
  | 'ok'
  | 'stacked'
  | 'blocked_overlap'
  | 'blocked_robot'
  | 'blocked_max_height'
  | 'blocked_bounds';

export interface PlacementCandidate {
  readonly type: FieldElementType;
  readonly x: number;
  readonly y: number;
  readonly rotationRad: number;
  readonly tier: 1 | 2;
  readonly widthM: number;
  readonly heightM: number;
  readonly radiusM: number;
}

export interface PlacementEvaluation {
  readonly valid: boolean;
  readonly reason: PlacementReason;
  readonly x: number;
  readonly y: number;
  readonly baseY: number;
  readonly supportId: string | null;
  readonly stackDepth: number;
}

export function getElementPhysicalHeightM(
  el: Pick<FieldElement, 'type' | 'radiusM' | 'tier'>
): number {
  switch (el.type) {
    case 'game_ball':
      return el.radiusM * 2;
    case 'game_cube':
    case 'metal_cube':
      return el.radiusM * 1.85;
    case 'heavy_crate':
      return 0.19;
    case 'wall':
      return 0.28;
    case 'low_barrier':
      return 0.08;
    case 'elevated_goal':
      return el.tier === 2 ? 0.34 : 0.18;
    case 'catapult_basket':
      return 0.24;
    default:
      return 0.008;
  }
}

export function canStackOn(topType: FieldElementType, supportType: FieldElementType): boolean {
  const flatTopSupports: readonly FieldElementType[] = [
    'elevated_goal',
    'heavy_crate',
    'metal_cube',
    'game_cube',
    'low_barrier',
  ];

  if (topType === 'game_ball' || topType === 'game_cube' || topType === 'metal_cube') {
    return flatTopSupports.includes(supportType) || supportType === 'catapult_basket';
  }
  if (topType === 'heavy_crate' || topType === 'catapult_basket') {
    return (
      supportType === 'elevated_goal' ||
      supportType === 'heavy_crate' ||
      supportType === 'low_barrier'
    );
  }
  if (topType === 'elevated_goal') {
    return supportType === 'elevated_goal' || supportType === 'heavy_crate';
  }
  return false;
}

export function isFloorElement(type: FieldElementType): boolean {
  return FIELD_ELEMENT_CATALOG[type].category === 'floor';
}

function isFloorLine(type: FieldElementType): boolean {
  return type === 'line_straight' || type === 'line_curve';
}

type Footprint2D =
  | { readonly kind: 'circle'; readonly x: number; readonly y: number; readonly r: number }
  | {
      readonly kind: 'obb';
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly rot: number;
    };

function getFootprint2D(el: {
  readonly type: FieldElementType;
  readonly x: number;
  readonly y: number;
  readonly rotationRad: number;
  readonly widthM: number;
  readonly heightM: number;
  readonly radiusM: number;
}): Footprint2D {
  if (el.type === 'game_ball' || el.type === 'catapult_basket') {
    return { kind: 'circle', x: el.x, y: el.y, r: el.radiusM };
  }
  if (el.type === 'metal_cube' || el.type === 'game_cube' || el.type === 'heavy_crate') {
    const s = el.radiusM * 1.85;
    return { kind: 'obb', x: el.x, y: el.y, w: s, h: s, rot: 0 };
  }
  return {
    kind: 'obb',
    x: el.x,
    y: el.y,
    w: el.widthM,
    h: el.heightM,
    rot: el.rotationRad,
  };
}

function getFootprintHalfExtents(fp: Footprint2D): { hx: number; hy: number } {
  if (fp.kind === 'circle') {
    return { hx: fp.r, hy: fp.r };
  }
  const cos = Math.abs(Math.cos(fp.rot));
  const sin = Math.abs(Math.sin(fp.rot));
  return {
    hx: (fp.w / 2) * cos + (fp.h / 2) * sin,
    hy: (fp.w / 2) * sin + (fp.h / 2) * cos,
  };
}

function isFootprintInsideField(
  fp: Footprint2D,
  widthM: number,
  heightM: number
): boolean {
  const { hx, hy } = getFootprintHalfExtents(fp);
  const eps = 0.005;
  return (
    fp.x - hx >= -eps &&
    fp.x + hx <= widthM + eps &&
    fp.y - hy >= -eps &&
    fp.y + hy <= heightM + eps
  );
}

function circleVsCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
  pad = SEAM_TOLERANCE_M
): boolean {
  const rSum = ar + br + pad;
  if (rSum <= 0) return false;
  return Math.hypot(ax - bx, ay - by) < rSum;
}

function circleVsOBB(
  cx: number,
  cy: number,
  cr: number,
  ox: number,
  oy: number,
  ow: number,
  oh: number,
  orot: number,
  pad = SEAM_TOLERANCE_M
): boolean {
  const dx = cx - ox;
  const dy = cy - oy;
  const cos = Math.cos(-orot);
  const sin = Math.sin(-orot);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const hw = ow / 2;
  const hh = oh / 2;
  const closestX = Math.max(-hw, Math.min(hw, lx));
  const closestY = Math.max(-hh, Math.min(hh, ly));
  const ddx = lx - closestX;
  const ddy = ly - closestY;
  const effR = cr + pad;
  if (effR <= 0) return false;
  return ddx * ddx + ddy * ddy < effR * effR;
}

function obbCorners(
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  rot: number
): readonly [number, number][] {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const local: readonly [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return local.map(([lx, ly]) => [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos]);
}

function obbVsOBB(
  a: { x: number; y: number; w: number; h: number; rot: number },
  b: { x: number; y: number; w: number; h: number; rot: number },
  pad = SEAM_TOLERANCE_M
): boolean {
  const shrink = pad / 2;
  const aHw = Math.max(0.005, a.w / 2 + shrink);
  const aHh = Math.max(0.005, a.h / 2 + shrink);
  const bHw = Math.max(0.005, b.w / 2 + shrink);
  const bHh = Math.max(0.005, b.h / 2 + shrink);

  const cornersA = obbCorners(a.x, a.y, aHw, aHh, a.rot);
  const cornersB = obbCorners(b.x, b.y, bHw, bHh, b.rot);

  const axes: readonly [number, number][] = [
    [Math.cos(a.rot), Math.sin(a.rot)],
    [-Math.sin(a.rot), Math.cos(a.rot)],
    [Math.cos(b.rot), Math.sin(b.rot)],
    [-Math.sin(b.rot), Math.cos(b.rot)],
  ];

  for (const [ax, ay] of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    for (const [px, py] of cornersA) {
      const proj = px * ax + py * ay;
      if (proj < minA) minA = proj;
      if (proj > maxA) maxA = proj;
    }

    let minB = Infinity;
    let maxB = -Infinity;
    for (const [px, py] of cornersB) {
      const proj = px * ax + py * ay;
      if (proj < minB) minB = proj;
      if (proj > maxB) maxB = proj;
    }

    if (maxA <= minB || maxB <= minA) {
      return false;
    }
  }
  return true;
}

function footprintsIntersect(a: Footprint2D, b: Footprint2D, pad = SEAM_TOLERANCE_M): boolean {
  if (a.kind === 'circle' && b.kind === 'circle') {
    return circleVsCircle(a.x, a.y, a.r, b.x, b.y, b.r, pad);
  }
  if (a.kind === 'circle' && b.kind === 'obb') {
    return circleVsOBB(a.x, a.y, a.r, b.x, b.y, b.w, b.h, b.rot, pad);
  }
  if (a.kind === 'obb' && b.kind === 'circle') {
    return circleVsOBB(b.x, b.y, b.r, a.x, a.y, a.w, a.h, a.rot, pad);
  }
  if (a.kind === 'obb' && b.kind === 'obb') {
    return obbVsOBB(a, b, pad);
  }
  return false;
}

function getStackDepth(el: FieldElement, byId: ReadonlyMap<string, FieldElement>): number {
  let depth = 1;
  let cur: FieldElement | undefined = el;
  const seen = new Set<string>();
  while (cur?.supportId && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parent = byId.get(cur.supportId);
    if (!parent) break;
    depth += 1;
    cur = parent;
  }
  return depth;
}

function getRobotRadiusM(robotConfig: RobotConfig): number {
  const hitbox = PART_CATALOG[robotConfig.chassis].hitbox;
  return Math.max(hitbox.widthM, hitbox.lengthM) / 2;
}

function intersectsRobot(
  fp: Footprint2D,
  layout: FieldLayout,
  robotConfig: RobotConfig
): boolean {
  const robotR = getRobotRadiusM(robotConfig);
  const rx = layout.startPose.position.x;
  const ry = layout.startPose.position.y;
  return footprintsIntersect(fp, { kind: 'circle', x: rx, y: ry, r: robotR }, 0.01);
}

function clampCandidateOntoSupport(
  candX: number,
  candY: number,
  candRadius: number,
  candType: FieldElementType,
  sup: FieldElement
): { x: number; y: number } {
  if (
    sup.type === 'metal_cube' ||
    sup.type === 'game_cube' ||
    candType === 'catapult_basket' ||
    candType === 'elevated_goal' ||
    (candType === 'heavy_crate' && sup.type === 'heavy_crate')
  ) {
    return { x: sup.x, y: sup.y };
  }

  if (sup.type === 'catapult_basket') {
    const maxR = Math.max(0.02, sup.radiusM - candRadius - 0.03);
    const dx = candX - sup.x;
    const dy = candY - sup.y;
    const d = Math.hypot(dx, dy);
    if (d <= maxR || d < 1e-9) return { x: candX, y: candY };
    return {
      x: sup.x + (dx / d) * maxR,
      y: sup.y + (dy / d) * maxR,
    };
  }

  // Wide rectangular supports: heavy_crate or elevated_goal
  const halfSpan =
    sup.type === 'heavy_crate'
      ? sup.radiusM * 0.925 - candRadius
      : sup.widthM / 2 - candRadius - 0.015;
  const safeHalf = Math.max(0, halfSpan);
  return {
    x: Math.max(sup.x - safeHalf, Math.min(sup.x + safeHalf, candX)),
    y: Math.max(sup.y - safeHalf, Math.min(sup.y + safeHalf, candY)),
  };
}

export function evaluatePlacement(
  candidate: PlacementCandidate,
  layout: FieldLayout,
  robotConfig: RobotConfig,
  options: { readonly ignoreIds?: readonly string[] } = {}
): PlacementEvaluation {
  const ignoreSet = new Set(options.ignoreIds ?? []);
  const candFp = getFootprint2D(candidate);
  const candHeight = getElementPhysicalHeightM(candidate);

  if (!isFootprintInsideField(candFp, layout.widthM, layout.heightM)) {
    return {
      valid: false,
      reason: 'blocked_bounds',
      x: candidate.x,
      y: candidate.y,
      baseY: 0,
      supportId: null,
      stackDepth: 1,
    };
  }

  // Floor lines never collide with other elements
  if (isFloorLine(candidate.type)) {
    return {
      valid: true,
      reason: 'ok',
      x: candidate.x,
      y: candidate.y,
      baseY: 0,
      supportId: null,
      stackDepth: 1,
    };
  }

  // Flat floor pads / slip zones only reject overlapping other flat floor pads / slip zones
  if (isFloorElement(candidate.type)) {
    for (const el of layout.elements) {
      if (ignoreSet.has(el.id)) continue;
      if (!isFloorElement(el.type) || isFloorLine(el.type)) continue;
      if (footprintsIntersect(candFp, getFootprint2D(el))) {
        return {
          valid: false,
          reason: 'blocked_overlap',
          x: candidate.x,
          y: candidate.y,
          baseY: 0,
          supportId: null,
          stackDepth: 1,
        };
      }
    }
    return {
      valid: true,
      reason: 'ok',
      x: candidate.x,
      y: candidate.y,
      baseY: 0,
      supportId: null,
      stackDepth: 1,
    };
  }

  // Solid elements cannot overlap the robot's start footprint
  if (intersectsRobot(candFp, layout, robotConfig)) {
    return {
      valid: false,
      reason: 'blocked_robot',
      x: candidate.x,
      y: candidate.y,
      baseY: 0,
      supportId: null,
      stackDepth: 1,
    };
  }

  const byId = new Map(layout.elements.map((el) => [el.id, el]));
  const solidElements = layout.elements.filter(
    (el) => !ignoreSet.has(el.id) && !isFloorElement(el.type)
  );

  const overlapping = solidElements.filter((el) =>
    footprintsIntersect(candFp, getFootprint2D(el))
  );

  if (overlapping.length === 0) {
    return {
      valid: true,
      reason: 'ok',
      x: candidate.x,
      y: candidate.y,
      baseY: 0,
      supportId: null,
      stackDepth: 1,
    };
  }

  // Sort overlapping elements from highest top surface downward
  const sortedByTop = [...overlapping].sort((a, b) => {
    const topA = (a.baseY ?? 0) + getElementPhysicalHeightM(a);
    const topB = (b.baseY ?? 0) + getElementPhysicalHeightM(b);
    return topB - topA;
  });

  const sup = sortedByTop[0];
  if (!canStackOn(candidate.type, sup.type)) {
    return {
      valid: false,
      reason: 'blocked_overlap',
      x: candidate.x,
      y: candidate.y,
      baseY: 0,
      supportId: null,
      stackDepth: 1,
    };
  }

  const nextDepth = getStackDepth(sup, byId) + 1;
  const targetBaseY =
    sup.type === 'catapult_basket'
      ? (sup.baseY ?? 0) + 0.024
      : (sup.baseY ?? 0) + getElementPhysicalHeightM(sup);

  if (nextDepth > MAX_STACK_DEPTH || targetBaseY + candHeight > MAX_STACK_HEIGHT_M + 0.005) {
    return {
      valid: false,
      reason: 'blocked_max_height',
      x: candidate.x,
      y: candidate.y,
      baseY: targetBaseY,
      supportId: sup.id,
      stackDepth: nextDepth,
    };
  }

  const snapped = clampCandidateOntoSupport(
    candidate.x,
    candidate.y,
    candidate.radiusM,
    candidate.type,
    sup
  );

  const stackedFp = getFootprint2D({
    ...candidate,
    x: snapped.x,
    y: snapped.y,
  });

  if (!isFootprintInsideField(stackedFp, layout.widthM, layout.heightM)) {
    return {
      valid: false,
      reason: 'blocked_bounds',
      x: snapped.x,
      y: snapped.y,
      baseY: targetBaseY,
      supportId: sup.id,
      stackDepth: nextDepth,
    };
  }

  const candTopY = targetBaseY + candHeight;

  // Verify no other solid element collides within the candidate's target vertical layer
  for (const other of solidElements) {
    if (other.id === sup.id) continue;
    const otherBot = other.baseY ?? 0;
    const otherTop = otherBot + getElementPhysicalHeightM(other);
    if (candTopY <= otherBot + 0.01 || otherTop <= targetBaseY + 0.01) continue;
    if (footprintsIntersect(stackedFp, getFootprint2D(other))) {
      return {
        valid: false,
        reason: 'blocked_overlap',
        x: snapped.x,
        y: snapped.y,
        baseY: targetBaseY,
        supportId: sup.id,
        stackDepth: nextDepth,
      };
    }
  }

  return {
    valid: true,
    reason: 'stacked',
    x: snapped.x,
    y: snapped.y,
    baseY: Math.round(targetBaseY * 10000) / 10000,
    supportId: sup.id,
    stackDepth: nextDepth,
  };
}

export function evaluateRobotPose(
  x: number,
  y: number,
  layout: FieldLayout,
  robotConfig: RobotConfig
): { readonly valid: boolean; readonly reason: 'ok' | 'blocked_overlap' | 'blocked_bounds' } {
  const robotR = getRobotRadiusM(robotConfig);
  const robotFp: Footprint2D = { kind: 'circle', x, y, r: robotR };

  if (!isFootprintInsideField(robotFp, layout.widthM, layout.heightM)) {
    return { valid: false, reason: 'blocked_bounds' };
  }

  for (const el of layout.elements) {
    if (isFloorElement(el.type)) continue;
    if ((el.baseY ?? 0) > 0.16) continue;
    if (footprintsIntersect(robotFp, getFootprint2D(el), 0.01)) {
      return { valid: false, reason: 'blocked_overlap' };
    }
  }

  return { valid: true, reason: 'ok' };
}

export function getStackedDescendants(
  elements: readonly FieldElement[],
  rootId: string
): string[] {
  const children: string[] = [];
  const queue = [rootId];
  const visited = new Set<string>([rootId]);

  while (queue.length > 0) {
    const parentId = queue.shift()!;
    for (const el of elements) {
      if (el.supportId === parentId && !visited.has(el.id)) {
        visited.add(el.id);
        children.push(el.id);
        queue.push(el.id);
      }
    }
  }

  return children;
}

export function settleElementsAfterRemoval(
  elements: readonly FieldElement[],
  removedId: string
): FieldElement[] {
  const remaining = elements.filter((el) => el.id !== removedId);
  const sorted = [...remaining].sort((a, b) => (a.baseY ?? 0) - (b.baseY ?? 0));
  const settledMap = new Map<string, FieldElement>();

  for (const el of sorted) {
    if (!el.supportId) {
      settledMap.set(el.id, el);
      continue;
    }

    const parent = settledMap.get(el.supportId);
    if (parent) {
      const nextBaseY =
        parent.type === 'catapult_basket'
          ? (parent.baseY ?? 0) + 0.024
          : (parent.baseY ?? 0) + getElementPhysicalHeightM(parent);
      settledMap.set(el.id, {
        ...el,
        baseY: Math.round(nextBaseY * 10000) / 10000,
      });
      continue;
    }

    // Parent was removed: check if another support sits below, otherwise drop to floor
    const lowerSolid = [...settledMap.values()]
      .filter((other) => !isFloorElement(other.type) && canStackOn(el.type, other.type))
      .filter((other) => footprintsIntersect(getFootprint2D(el), getFootprint2D(other)))
      .sort(
        (a, b) =>
          (b.baseY ?? 0) + getElementPhysicalHeightM(b) -
          ((a.baseY ?? 0) + getElementPhysicalHeightM(a))
      );

    if (lowerSolid.length > 0) {
      const newSup = lowerSolid[0];
      const nextBaseY =
        newSup.type === 'catapult_basket'
          ? (newSup.baseY ?? 0) + 0.024
          : (newSup.baseY ?? 0) + getElementPhysicalHeightM(newSup);
      settledMap.set(el.id, {
        ...el,
        supportId: newSup.id,
        baseY: Math.round(nextBaseY * 10000) / 10000,
      });
    } else {
      settledMap.set(el.id, {
        ...el,
        supportId: null,
        baseY: 0,
      });
    }
  }

  return remaining.map((el) => settledMap.get(el.id) ?? el);
}

export function findNearestValidDuplicateSpot(
  source: FieldElement,
  layout: FieldLayout,
  robotConfig: RobotConfig,
  snapEnabled: boolean
): PlacementEvaluation | null {
  const step = Math.max(0.3, source.radiusM * 2.4);
  const offsets: readonly [number, number][] = [
    [step, 0],
    [0, step],
    [-step, 0],
    [0, -step],
    [step, step],
    [-step, step],
    [step, -step],
    [-step, -step],
    [step * 2, 0],
    [0, step * 2],
    [-step * 2, 0],
    [0, -step * 2],
  ];

  for (const [ox, oy] of offsets) {
    const cx = snapCoordinate(source.x + ox, snapEnabled);
    const cy = snapCoordinate(source.y + oy, snapEnabled);
    const evalRes = evaluatePlacement(
      {
        type: source.type,
        x: cx,
        y: cy,
        rotationRad: source.rotationRad,
        tier: source.tier,
        widthM: source.widthM,
        heightM: source.heightM,
        radiusM: source.radiusM,
      },
      layout,
      robotConfig
    );
    if (evalRes.valid && evalRes.reason === 'ok') {
      return evalRes;
    }
  }
  return null;
}

export interface Ray3D {
  readonly origin: readonly [number, number, number];
  readonly direction: readonly [number, number, number];
}

export interface RayPickHit {
  readonly element: FieldElement;
  readonly distance: number;
  readonly hitPoint3D: readonly [number, number, number];
  readonly hitWorld: { readonly x: number; readonly y: number };
}

export function intersectRayHorizontalPlane(
  ray: Ray3D,
  planeY: number,
  widthM: number,
  heightM: number
): { x: number; y: number } | null {
  const dy = ray.direction[1];
  if (Math.abs(dy) < 1e-6) return null;
  const t = (planeY - ray.origin[1]) / dy;
  if (t < 0) return null;
  const px = ray.origin[0] + ray.direction[0] * t;
  const pz = ray.origin[2] + ray.direction[2] * t;
  return {
    x: px + widthM / 2,
    y: heightM / 2 - pz,
  };
}

export function intersectRayBox3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number
): number | null {
  let tMin = -Infinity;
  let tMax = Infinity;

  const slabs: readonly [number, number, number, number][] = [
    [ox, dx, minX, maxX],
    [oy, dy, minY, maxY],
    [oz, dz, minZ, maxZ],
  ];

  for (const [o, d, bMin, bMax] of slabs) {
    if (Math.abs(d) < 1e-8) {
      if (o < bMin || o > bMax) return null;
    } else {
      let t1 = (bMin - o) / d;
      let t2 = (bMax - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }

  if (tMax < 0) return null;
  return tMin >= 0 ? tMin : tMax;
}

export function pickElementByRay3D(
  ray: Ray3D,
  layout: FieldLayout,
  options: { readonly ignoreIds?: readonly string[]; readonly pad?: number } = {}
): RayPickHit | null {
  const ignoreSet = new Set(options.ignoreIds ?? []);
  const pad = options.pad ?? 0;

  const hits: { hit: RayPickHit; topY: number }[] = [];

  for (const el of layout.elements) {
    if (ignoreSet.has(el.id) || isFloorElement(el.type)) continue;

    const cx = el.x - layout.widthM / 2;
    const cz = layout.heightM / 2 - el.y;
    const minY = el.baseY ?? 0;
    const maxY = minY + getElementPhysicalHeightM(el);
    const rotY = el.rotationRad;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);

    // Transform ray into element local space (inverse Three.js Y rotation)
    const relOx = ray.origin[0] - cx;
    const relOz = ray.origin[2] - cz;
    const lox = relOx * cos - relOz * sin;
    const loz = relOx * sin + relOz * cos;

    const ldx = ray.direction[0] * cos - ray.direction[2] * sin;
    const ldz = ray.direction[0] * sin + ray.direction[2] * cos;

    let hx: number;
    let hz: number;
    if (el.type === 'game_ball' || el.type === 'catapult_basket') {
      hx = el.radiusM + pad;
      hz = el.radiusM + pad;
    } else if (el.type === 'metal_cube' || el.type === 'game_cube' || el.type === 'heavy_crate') {
      const half = (el.radiusM * 1.85) / 2 + pad;
      hx = half;
      hz = half;
    } else {
      hx = el.widthM / 2 + pad;
      hz = el.heightM / 2 + pad;
    }

    const t = intersectRayBox3D(
      lox,
      ray.origin[1],
      loz,
      ldx,
      ray.direction[1],
      ldz,
      -hx,
      hx,
      minY,
      maxY,
      -hz,
      hz
    );

    if (t === null) continue;

    const hitX = ray.origin[0] + ray.direction[0] * t;
    const hitY = ray.origin[1] + ray.direction[1] * t;
    const hitZ = ray.origin[2] + ray.direction[2] * t;
    hits.push({
      hit: {
        element: el,
        distance: t,
        hitPoint3D: [hitX, hitY, hitZ],
        hitWorld: {
          x: hitX + layout.widthM / 2,
          y: layout.heightM / 2 - hitZ,
        },
      },
      topY: maxY,
    });
  }

  if (hits.length === 0) return null;

  hits.sort((a, b) => {
    if (Math.abs(a.hit.distance - b.hit.distance) <= 0.02) {
      return b.topY - a.topY;
    }
    return a.hit.distance - b.hit.distance;
  });

  return hits[0].hit;
}

export function resolveSupportTargetFromRay3D(
  ray: Ray3D,
  candType: FieldElementType,
  candRadiusM: number,
  layout: FieldLayout,
  options: { readonly ignoreIds?: readonly string[]; readonly pad?: number } = {}
): {
  readonly x: number;
  readonly y: number;
  readonly hitElement: FieldElement;
  readonly stackable: boolean;
} | null {
  const hit = pickElementByRay3D(ray, layout, options);
  if (!hit) return null;

  const sup = hit.element;
  const stackable = canStackOn(candType, sup.type);
  if (!stackable) {
    return {
      x: sup.x,
      y: sup.y,
      hitElement: sup,
      stackable: false,
    };
  }

  const topY = (sup.baseY ?? 0) + getElementPhysicalHeightM(sup);
  const topHit = intersectRayHorizontalPlane(ray, topY, layout.widthM, layout.heightM);
  const candX = topHit ? topHit.x : hit.hitWorld.x;
  const candY = topHit ? topHit.y : hit.hitWorld.y;

  const clamped = clampCandidateOntoSupport(candX, candY, candRadiusM, candType, sup);
  return {
    x: clamped.x,
    y: clamped.y,
    hitElement: sup,
    stackable: true,
  };
}
