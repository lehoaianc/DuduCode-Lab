/**
 * Deterministic 2D Top-Down Robotics Simulator.
 *
 * Implements kinematics (Grip, Omni, Mecanum strafe, Tank Treads traction vs
 * ice/oil drift), OBB wall/obstacle/crate collisions, 2-slot manipulators
 * (including airborne catapult arcs and elevated goal scoring), and 4 sensors
 * across 18 hardware parts.
 *
 * Pure TypeScript: no React, DOM or Three.js imports.
 */
import { EngineError } from './errors';
import type { ActionResult, RuntimeValue, VmHost } from './interpreter';
import {
  HEAVY_CRATE_PUSH_POWER,
  computeRobotStats,
  type RobotApi,
  type RobotConfig,
  type RobotStats,
  type SensorColor,
} from './robotCatalog';
import {
  getColorSensorSampleLocalM,
  getDistanceSensorEyeLocalM,
  getLineFollowerLocalM,
  getRobotColliderProfile,
  type LocalColliderBox,
  type RobotColliderProfile,
} from './robotGeometry';
import type { RobotPose2D } from './types';

export const MAX_ULTRASONIC_CM = 400;
export const MAX_INTAKE_CUBES = 2;

const BASE_IDLE_DRAW_PER_SEC = 0.4;
const BASE_DRIVE_DRAW_PER_SEC = 4.0;
const SLIP_ACCEL_SCALE = 0.15;
const NORMAL_ACCEL_SCALE = 2.5;
const BRAKE_ACCEL_SCALE = 5.5;
const SOLVER_ITERATIONS = 5;
const BAY_TRANSFER_SEC = 0.28;
const CATAPULT_TRANSFER_SEC = 0.42;
const GHOST_MIN_DIST_M = 0.04;
const GHOST_MIN_ANGLE_RAD = 0.08;
const CATAPULT_RELOAD_SEC = 0.6;
const CATAPULT_FLIGHT_SEC = 0.45;
const CATAPULT_ARC_HEIGHT_M = 0.42;
const CATAPULT_BASKET_HEIGHT_M = 0.24;
const CATAPULT_BASKET_BASE_TOP_M = 0.024;
const DISTANCE_RAY_SLOPE = 0.12;
const LIFT_STEP_TIME_SEC = 0.25;
const LIFT_CM_PER_LEVEL = 15;

export interface RectZone {
  /** Center X in meters */
  readonly x: number;
  /** Center Y in meters */
  readonly y: number;
  readonly widthM: number;
  readonly heightM: number;
}

export interface SurfaceZone extends RectZone {
  readonly kind: 'ice' | 'oil';
}

export interface ColorZone extends RectZone {
  readonly color: Exclude<SensorColor, 'none'>;
}

export interface Obstacle extends RectZone {
  readonly id: string;
  readonly rotationRad?: number;
  readonly kind?: 'wall' | 'low_barrier' | 'pillar';
}

export type FloorLinePath =
  | {
      readonly id: string;
      readonly kind: 'straight';
      readonly x: number;
      readonly y: number;
      readonly lengthM: number;
      readonly widthM: number;
      readonly rotationRad: number;
    }
  | {
      readonly id: string;
      readonly kind: 'curve90';
      readonly x: number;
      readonly y: number;
      readonly radiusM: number;
      readonly widthM: number;
      readonly rotationRad: number;
    };

export interface GoalZone extends RectZone {
  readonly id: string;
  readonly kind: 'floor_zone' | 'elevated_goal' | 'catapult_basket';
  readonly radiusM?: number;
  readonly baseY?: number;
  readonly deckHeightM?: number;
  readonly levelRequired: 0 | 1 | 2;
  readonly color?: SensorColor | 'any';
}

export type ArenaObjectKind =
  | 'cube'
  | 'energy_core'
  | 'heavy_crate'
  | 'ball'
  | 'game_cube'
  | 'metal_cube';

export interface ArenaObject {
  readonly id: string;
  readonly kind: ArenaObjectKind;
  x: number;
  y: number;
  readonly radiusM: number;
  readonly color: Exclude<SensorColor, 'none'>;
  baseY?: number;
  collected?: boolean;
  held?: boolean;
  inFlight?: boolean;
  elevationLevel?: number;
  scoredGoalId?: string | null;
  containedBasketId?: string | null;
}

function objectPhysicalHeight(kind: ArenaObjectKind, radiusM: number): number {
  if (kind === 'heavy_crate') return 0.19;
  if (kind === 'metal_cube' || kind === 'game_cube') return radiusM * 1.85;
  return radiusM * 2;
}

export interface ArenaConfig {
  readonly widthM: number;
  readonly heightM: number;
  readonly startPose: RobotPose2D;
  readonly obstacles?: readonly Obstacle[];
  readonly surfaceZones?: readonly SurfaceZone[];
  readonly colorZones?: readonly ColorZone[];
  readonly linePaths?: readonly FloorLinePath[];
  readonly goalZones?: readonly GoalZone[];
  readonly objects?: readonly ArenaObject[];
  readonly infiniteBattery?: boolean;
}

export interface GhostWaypoint {
  readonly x: number;
  readonly y: number;
  readonly headingRad: number;
  readonly timeSec: number;
}

export interface ProjectileSnapshot {
  readonly objectId: string;
  readonly color: Exclude<SensorColor, 'none'>;
  readonly startX: number;
  readonly startY: number;
  readonly startHeightM: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetHeightM: number;
  readonly x: number;
  readonly y: number;
  readonly progress: number;
  readonly arcHeightM: number;
}

export interface CargoBallSnapshot {
  readonly objectId: string;
  readonly color: Exclude<SensorColor, 'none'>;
  readonly radiusM: number;
  readonly progress: number;
  readonly slotIndex: number;
  readonly mode: 'bay' | 'catapult';
}

interface ActiveCargoItem {
  readonly objectId: string;
  readonly color: Exclude<SensorColor, 'none'>;
  readonly radiusM: number;
  progress: number;
  readonly slotIndex: number;
  readonly mode: 'bay' | 'catapult';
}

interface ActiveProjectile {
  readonly objectId: string;
  readonly color: Exclude<SensorColor, 'none'>;
  readonly startX: number;
  readonly startY: number;
  readonly startHeightM: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetHeightM: number;
  readonly capturedBasketId: string | null;
  readonly durationSec: number;
  elapsedSec: number;
}

export interface SensorReadingsSnapshot {
  readonly distanceCm: number;
  readonly distanceRay: {
    readonly originX: number;
    readonly originY: number;
    readonly originHeightM: number;
    readonly hitX: number;
    readonly hitY: number;
    readonly hitHeightM: number;
  };
  readonly color: SensorColor;
  readonly colorHasObject: boolean;
  readonly lineOnLine: boolean;
  readonly lineOffset: number;
  readonly lineChannels: {
    readonly left: boolean;
    readonly center: boolean;
    readonly right: boolean;
  };
  readonly gpsXCm: number;
  readonly gpsYCm: number;
  readonly gpsAngleDeg: number;
}

export interface Telemetry {
  readonly elapsedTime: number;
  readonly batteryUsedPct: number;
  readonly batteryRemaining: number;
  readonly collisions: number;
  readonly lineCount: number;
}

export interface RobotSnapshot {
  readonly x: number;
  readonly y: number;
  readonly headingRad: number;
  readonly vx: number;
  readonly vy: number;
  readonly speedMps: number;
  readonly clawClosed: boolean;
  readonly magnetActive: boolean;
  readonly magnetLowered: boolean;
  readonly heldObjectId: string | null;
  readonly intakeActive: boolean;
  readonly intakeCount: number;
  readonly cargoItems: readonly CargoBallSnapshot[];
  readonly catapultReady: boolean;
  readonly liftLevel: number;
  readonly liftHeightCm: number;
  readonly liftVisualCm: number;
  readonly onSlipZone: boolean;
  readonly batteryRemaining: number;
  readonly batteryMax: number;
  readonly turnRemainingRad: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function pointInRect(px: number, py: number, rect: RectZone): boolean {
  const halfW = rect.widthM / 2;
  const halfH = rect.heightM / 2;
  return px >= rect.x - halfW && px <= rect.x + halfW && py >= rect.y - halfH && py <= rect.y + halfH;
}

function worldToLocal(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rotationRad: number
): { x: number; y: number } {
  const dx = px - cx;
  const dy = py - cy;
  if (Math.abs(rotationRad) < 1e-9) return { x: dx, y: dy };
  const cos = Math.cos(-rotationRad);
  const sin = Math.sin(-rotationRad);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

function localToWorldVec(
  vx: number,
  vy: number,
  rotationRad: number
): { x: number; y: number } {
  if (Math.abs(rotationRad) < 1e-9) return { x: vx, y: vy };
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);
  return {
    x: vx * cos - vy * sin,
    y: vx * sin + vy * cos,
  };
}

function rayAABBInterval(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): { tMin: number; tMax: number } | null {
  let tMin = -Infinity;
  let tMax = Infinity;

  if (Math.abs(dx) < 1e-9) {
    if (ox < minX || ox > maxX) return null;
  } else {
    let t1 = (minX - ox) / dx;
    let t2 = (maxX - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-9) {
    if (oy < minY || oy > maxY) return null;
  } else {
    let t1 = (minY - oy) / dy;
    let t2 = (maxY - oy) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (tMax < 0) return null;
  return { tMin, tMax };
}

function rayOBBInterval(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  rect: RectZone,
  rotationRad = 0
): { tMin: number; tMax: number } | null {
  if (Math.abs(rotationRad) < 1e-9) {
    return rayAABBInterval(
      ox,
      oy,
      dx,
      dy,
      rect.x - rect.widthM / 2,
      rect.x + rect.widthM / 2,
      rect.y - rect.heightM / 2,
      rect.y + rect.heightM / 2
    );
  }
  const localOrigin = worldToLocal(ox, oy, rect.x, rect.y, rotationRad);
  const cos = Math.cos(-rotationRad);
  const sin = Math.sin(-rotationRad);
  const ldx = dx * cos - dy * sin;
  const ldy = dx * sin + dy * cos;
  return rayAABBInterval(
    localOrigin.x,
    localOrigin.y,
    ldx,
    ldy,
    -rect.widthM / 2,
    rect.widthM / 2,
    -rect.heightM / 2,
    rect.heightM / 2
  );
}

function clipVerticalInterval(
  tMin: number,
  tMax: number,
  oz: number,
  dz: number,
  minZ: number,
  maxZ: number
): number | null {
  let lo = Math.max(0, tMin);
  let hi = tMax;
  if (Math.abs(dz) < 1e-9) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    let tz1 = (minZ - oz) / dz;
    let tz2 = (maxZ - oz) / dz;
    if (tz1 > tz2) [tz1, tz2] = [tz2, tz1];
    lo = Math.max(lo, tz1);
    hi = Math.min(hi, tz2);
  }
  return lo <= hi ? lo : null;
}

function ray3DOBB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  rect: RectZone,
  rotationRad: number,
  minZ: number,
  maxZ: number
): number | null {
  const xy = rayOBBInterval(ox, oy, dx, dy, rect, rotationRad);
  if (!xy) return null;
  return clipVerticalInterval(xy.tMin, xy.tMax, oz, dz, minZ, maxZ);
}

function ray3DCylinder(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  radius: number,
  minZ: number,
  maxZ: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b - sqrtD) / 2;
  const t2 = (-b + sqrtD) / 2;
  if (t2 < 0) return null;
  return clipVerticalInterval(t1, t2, oz, dz, minZ, maxZ);
}

function ray3DSphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const fz = oz - cz;
  const a = dx * dx + dy * dy + dz * dz;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  const c = fx * fx + fy * fy + fz * fz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b - sqrtD) / (2 * a);
  const t2 = (-b + sqrtD) / (2 * a);
  if (t1 >= 0) return t1;
  if (t2 >= 0) return t2;
  return null;
}

function nearestPointOnLinePath(
  px: number,
  py: number,
  path: FloorLinePath
): { cx: number; cy: number; dist: number } {
  const local = worldToLocal(px, py, path.x, path.y, path.rotationRad);

  if (path.kind === 'straight') {
    const halfLen = path.lengthM / 2;
    const clampedX = clamp(local.x, -halfLen, halfLen);
    const dx = local.x - clampedX;
    const dy = local.y;
    const worldOffset = localToWorldVec(clampedX, 0, path.rotationRad);
    return {
      cx: path.x + worldOffset.x,
      cy: path.y + worldOffset.y,
      dist: Math.hypot(dx, dy),
    };
  }

  // Quarter-circle arc centered at local (-R/2, -R/2) spanning [0, PI/2]
  const R = path.radiusM;
  const arcCx = -R / 2;
  const arcCy = -R / 2;
  const dx = local.x - arcCx;
  const dy = local.y - arcCy;

  let nearestLx: number;
  let nearestLy: number;

  if (dx >= 0 && dy >= 0) {
    const r = Math.hypot(dx, dy);
    if (r < 1e-9) {
      nearestLx = arcCx + R;
      nearestLy = arcCy;
    } else {
      nearestLx = arcCx + (dx / r) * R;
      nearestLy = arcCy + (dy / r) * R;
    }
  } else if (dx >= dy) {
    nearestLx = arcCx + R;
    nearestLy = arcCy;
  } else {
    nearestLx = arcCx;
    nearestLy = arcCy + R;
  }

  const worldOffset = localToWorldVec(nearestLx, nearestLy, path.rotationRad);
  return {
    cx: path.x + worldOffset.x,
    cy: path.y + worldOffset.y,
    dist: Math.hypot(local.x - nearestLx, local.y - nearestLy),
  };
}

interface WorldOBB {
  readonly cx: number;
  readonly cy: number;
  readonly halfU: number;
  readonly halfV: number;
  readonly ux: number;
  readonly uy: number;
  readonly vx: number;
  readonly vy: number;
}

interface MtvResult {
  readonly hit: boolean;
  readonly mtvX: number;
  readonly mtvY: number;
  readonly nx: number;
  readonly ny: number;
}

const NO_HIT: MtvResult = { hit: false, mtvX: 0, mtvY: 0, nx: 0, ny: 0 };

function localBoxToWorldOBB(
  rx: number,
  ry: number,
  headingRad: number,
  box: LocalColliderBox
): WorldOBB {
  const ux = Math.cos(headingRad);
  const uy = Math.sin(headingRad);
  const vx = -uy;
  const vy = ux;
  const fwdMid = (box.minFwd + box.maxFwd) * 0.5;
  const latMid = (box.minLat + box.maxLat) * 0.5;
  return {
    cx: rx + ux * fwdMid + vx * latMid,
    cy: ry + uy * fwdMid + vy * latMid,
    halfU: Math.max(0.002, (box.maxFwd - box.minFwd) * 0.5),
    halfV: Math.max(0.002, (box.maxLat - box.minLat) * 0.5),
    ux,
    uy,
    vx,
    vy,
  };
}

function zoneToWorldOBB(rect: RectZone, rotationRad = 0): WorldOBB {
  const ux = Math.cos(rotationRad);
  const uy = Math.sin(rotationRad);
  return {
    cx: rect.x,
    cy: rect.y,
    halfU: rect.widthM * 0.5,
    halfV: rect.heightM * 0.5,
    ux,
    uy,
    vx: -uy,
    vy: ux,
  };
}

function isBoxPiece(kind: ArenaObjectKind): boolean {
  return kind === 'game_cube' || kind === 'metal_cube' || kind === 'heavy_crate';
}

function objectHalfExtentM(obj: ArenaObject): number {
  return isBoxPiece(obj.kind) ? obj.radiusM * 0.925 : obj.radiusM;
}

function objectAsWorldOBB(obj: ArenaObject): WorldOBB {
  const half = objectHalfExtentM(obj);
  return {
    cx: obj.x,
    cy: obj.y,
    halfU: half,
    halfV: half,
    ux: 1,
    uy: 0,
    vx: 0,
    vy: 1,
  };
}

/**
 * 2D Separating Axis Theorem: returns the shortest translation vector moving `a` out of `b`.
 */
function resolveOBBOBB(a: WorldOBB, b: WorldOBB): MtvResult {
  const dx = a.cx - b.cx;
  const dy = a.cy - b.cy;

  let minOverlap = Infinity;
  let bestNx = 1;
  let bestNy = 0;

  const axes: readonly [number, number][] = [
    [a.ux, a.uy],
    [a.vx, a.vy],
    [b.ux, b.uy],
    [b.vx, b.vy],
  ];

  for (let i = 0; i < 4; i++) {
    const ax = axes[i][0];
    const ay = axes[i][1];
    const centerDist = dx * ax + dy * ay;
    const projA =
      a.halfU * Math.abs(a.ux * ax + a.uy * ay) +
      a.halfV * Math.abs(a.vx * ax + a.vy * ay);
    const projB =
      b.halfU * Math.abs(b.ux * ax + b.uy * ay) +
      b.halfV * Math.abs(b.vx * ax + b.vy * ay);
    const overlap = projA + projB - Math.abs(centerDist);
    if (overlap <= 1e-9) {
      return NO_HIT;
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = centerDist < 0 ? -1 : 1;
      bestNx = ax * sign;
      bestNy = ay * sign;
    }
  }

  return {
    hit: true,
    mtvX: bestNx * minOverlap,
    mtvY: bestNy * minOverlap,
    nx: bestNx,
    ny: bestNy,
  };
}

/**
 * Resolves a circle against an oriented box, returning the shortest vector moving circle out of `obb`.
 */
function resolveCircleWorldOBB(
  cx: number,
  cy: number,
  radius: number,
  obb: WorldOBB
): MtvResult {
  const dx = cx - obb.cx;
  const dy = cy - obb.cy;
  const u = dx * obb.ux + dy * obb.uy;
  const v = dx * obb.vx + dy * obb.vy;
  const cu = clamp(u, -obb.halfU, obb.halfU);
  const cv = clamp(v, -obb.halfV, obb.halfV);
  const du = u - cu;
  const dv = v - cv;
  const distSq = du * du + dv * dv;

  if (distSq >= radius * radius - 1e-12) {
    return NO_HIT;
  }

  if (distSq > 1e-12) {
    const dist = Math.sqrt(distSq);
    const nu = du / dist;
    const nv = dv / dist;
    const push = radius - dist;
    const nx = nu * obb.ux + nv * obb.vx;
    const ny = nu * obb.uy + nv * obb.vy;
    return { hit: true, mtvX: nx * push, mtvY: ny * push, nx, ny };
  }

  const penU = obb.halfU - Math.abs(u);
  const penV = obb.halfV - Math.abs(v);
  let nu = 0;
  let nv = 0;
  let push = 0;
  if (penU < penV) {
    nu = u >= 0 ? 1 : -1;
    push = penU + radius;
  } else {
    nv = v >= 0 ? 1 : -1;
    push = penV + radius;
  }
  const nx = nu * obb.ux + nv * obb.vx;
  const ny = nu * obb.uy + nv * obb.vy;
  return { hit: true, mtvX: nx * push, mtvY: ny * push, nx, ny };
}

function obbBounds(obb: WorldOBB): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const ex = obb.halfU * Math.abs(obb.ux) + obb.halfV * Math.abs(obb.vx);
  const ey = obb.halfU * Math.abs(obb.uy) + obb.halfV * Math.abs(obb.vy);
  return {
    minX: obb.cx - ex,
    maxX: obb.cx + ex,
    minY: obb.cy - ey,
    maxY: obb.cy + ey,
  };
}

export class Physics2DWorld implements VmHost {
  readonly stats: RobotStats;
  private readonly robotRadius: number;
  private readonly unlockedSet: ReadonlySet<string>;

  private x = 0;
  private y = 0;
  private headingRad = 0;
  private vx = 0;
  private vy = 0;
  private driveCmd = 0;
  private strafeCmd = 0;
  private turnRemainingRad = 0;

  private clawClosed = false;
  private magnetActive = false;
  private magnetLowered = false;
  private heldObjectId: string | null = null;
  private intakeActive = false;
  private collectedCubeIds: string[] = [];
  private cargoQueue: ActiveCargoItem[] = [];
  private catapultCooldownSec = 0;
  private liftLevel = 0;
  private liftTargetLevel = 0;
  private liftRemainingSec = 0;
  private liftVisualCm = 0;

  private batteryRemaining = 0;
  private elapsedTime = 0;
  private collisions = 0;
  private lineCount = 0;
  private missionActive = true;

  private objects: ArenaObject[] = [];
  private projectiles: ActiveProjectile[] = [];
  private activeContacts = new Set<string>();
  private ghostTrail: GhostWaypoint[] = [];
  private pressedKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private manualDriveMode = false;
  private printHandler: ((text: string) => void) | null = null;

  constructor(
    readonly config: RobotConfig,
    readonly arena: ArenaConfig
  ) {
    this.stats = computeRobotStats(config);
    this.robotRadius = Math.max(this.stats.hitbox.widthM, this.stats.hitbox.lengthM) / 2;
    this.unlockedSet = new Set(this.stats.unlockedAPIs);
    this.reset();
  }

  reset(): void {
    this.x = clamp(this.arena.startPose.position.x, this.robotRadius, this.arena.widthM - this.robotRadius);
    this.y = clamp(this.arena.startPose.position.y, this.robotRadius, this.arena.heightM - this.robotRadius);
    this.headingRad = this.arena.startPose.headingRad;
    this.vx = 0;
    this.vy = 0;
    this.driveCmd = 0;
    this.strafeCmd = 0;
    this.turnRemainingRad = 0;
    this.manualDriveMode = false;

    this.clawClosed = false;
    this.magnetActive = false;
    this.magnetLowered = false;
    this.heldObjectId = null;
    this.intakeActive = false;
    this.collectedCubeIds = [];
    this.cargoQueue = [];
    this.catapultCooldownSec = 0;
    this.liftLevel = 0;
    this.liftTargetLevel = 0;
    this.liftRemainingSec = 0;
    this.liftVisualCm = 0;

    this.batteryRemaining = this.stats.batteryMax;
    this.elapsedTime = 0;
    this.collisions = 0;
    this.missionActive = true;
    this.activeContacts.clear();
    this.pressedKeys.clear();
    this.justPressedKeys.clear();
    this.projectiles = [];

    this.objects = (this.arena.objects ?? []).map((obj) => ({
      ...obj,
      baseY: obj.baseY ?? 0,
      collected: false,
      held: false,
      inFlight: false,
      elevationLevel: obj.elevationLevel ?? 0,
      scoredGoalId: obj.scoredGoalId ?? null,
      containedBasketId: obj.containedBasketId ?? null,
    }));
    this.ghostTrail = [{ x: this.x, y: this.y, headingRad: this.headingRad, timeSec: 0 }];
  }

  setPrintHandler(handler: ((text: string) => void) | null): void {
    this.printHandler = handler;
  }

  onPrint(text: string): void {
    this.printHandler?.(text);
  }

  stopDrive(): void {
    this.driveCmd = 0;
    this.strafeCmd = 0;
    this.turnRemainingRad = 0;
    this.manualDriveMode = false;
    this.vx = 0;
    this.vy = 0;
  }

  setManualDrive(
    drivePct: number,
    turnDir: -1 | 0 | 1,
    strafePct = 0,
    dtSec = 1 / 30
  ): void {
    this.manualDriveMode = true;
    this.driveCmd = clamp(drivePct, -100, 100) / 100;
    this.strafeCmd = this.stats.holonomic ? clamp(strafePct, -100, 100) / 100 : 0;
    if (turnDir !== 0) {
      this.turnRemainingRad =
        turnDir * ((this.stats.turnRateDps * Math.PI) / 180) * dtSec * 1.4;
    } else {
      this.turnRemainingRad = 0;
    }
  }

  setKeyState(key: string, pressed: boolean): void {
    const norm = key.toUpperCase();
    if (pressed) {
      if (!this.pressedKeys.has(norm)) {
        this.justPressedKeys.add(norm);
      }
      this.pressedKeys.add(norm);
    } else {
      this.pressedKeys.delete(norm);
    }
  }

  setMissionActive(active: boolean): void {
    this.missionActive = active;
  }

  setLineCount(count: number): void {
    this.lineCount = Math.max(0, Math.floor(count));
  }

  isActionComplete(): boolean {
    if (this.batteryRemaining <= 0) return true;
    return Math.abs(this.turnRemainingRad) <= 1e-6 && this.liftRemainingSec <= 1e-6;
  }

  hasActiveSettleWork(): boolean {
    return (
      this.projectiles.length > 0 ||
      this.catapultCooldownSec > 0 ||
      this.cargoQueue.some((c) => c.progress < 1) ||
      Math.hypot(this.vx, this.vy) > 0.015 ||
      !this.isActionComplete()
    );
  }

  callApi(api: RobotApi, args: RuntimeValue[]): ActionResult {
    if (!api.startsWith('mission.') && !api.startsWith('key.') && !this.unlockedSet.has(api)) {
      throw new EngineError('errors.runtime.missingHardware', 1, 1, { api });
    }

    switch (api) {
      case 'wheels.drive': {
        const raw = Number(args[0] ?? 0);
        const spd = Number.isFinite(raw) ? raw : 0;
        this.driveCmd = clamp(spd, -100, 100) / 100;
        return { value: null };
      }
      case 'wheels.strafe': {
        const raw = Number(args[0] ?? 0);
        const spd = Number.isFinite(raw) ? raw : 0;
        if (this.stats.holonomic) {
          this.strafeCmd = clamp(spd, -100, 100) / 100;
        }
        return { value: null };
      }
      case 'wheels.turn': {
        const raw = Number(args[0] ?? 0);
        const deg = Number.isFinite(raw) ? raw : 0;
        this.manualDriveMode = false;
        this.turnRemainingRad += (deg * Math.PI) / 180;
        return { value: null, pending: Math.abs(this.turnRemainingRad) > 1e-6 };
      }
      case 'intake.on':
        this.intakeActive = true;
        return { value: null };
      case 'intake.off':
        this.intakeActive = false;
        return { value: null };
      case 'intake.reverse':
        if (this.config.topTool === 'catapult_launcher') {
          return { value: null };
        }
        this.intakeActive = false;
        this.ejectCollectedItems('front');
        return { value: null };
      case 'intake.count':
        return { value: this.collectedCubeIds.length };
      case 'claw.grab':
        return { value: this.grabWithClaw() };
      case 'claw.release':
        this.releaseHeldObject();
        return { value: null };
      case 'claw.is_holding':
        return { value: this.heldObjectId !== null };
      case 'magnet.down':
        this.magnetLowered = true;
        if (this.magnetActive && this.heldObjectId === null) {
          this.grabMagneticItem();
        }
        return { value: null };
      case 'magnet.up':
        this.magnetLowered = false;
        return { value: null };
      case 'magnet.on':
        this.magnetActive = true;
        return { value: this.grabMagneticItem() };
      case 'magnet.off':
        this.magnetActive = false;
        this.releaseHeldObject();
        return { value: null };
      case 'magnet.is_holding':
        return { value: this.heldObjectId !== null };
      case 'catapult.launch':
        return { value: this.launchCatapult() };
      case 'catapult.is_ready':
        return { value: this.catapultCooldownSec <= 0 };
      case 'lift.set_level': {
        const raw = Number(args[0] ?? 0);
        const lvl = clamp(Math.round(Number.isFinite(raw) ? raw : 0), 0, 2);
        const delta = Math.abs(lvl - this.liftLevel);
        this.liftTargetLevel = lvl;
        if (delta === 0) {
          this.liftRemainingSec = 0;
          this.liftVisualCm = this.liftLevel * LIFT_CM_PER_LEVEL;
          return { value: null };
        }
        this.liftRemainingSec = delta * LIFT_STEP_TIME_SEC;
        return { value: null, pending: true };
      }
      case 'lift.height':
        return { value: Math.round(this.liftVisualCm) };
      case 'sensor.distance':
        return { value: this.raycastDistance().distanceCm };
      case 'color.read':
        return { value: this.sampleColorSensor() };
      case 'color.has_object':
        return { value: this.hasNearbyColorObject() };
      case 'line.on_line':
        return { value: this.isOnFloorLine() };
      case 'line.offset':
        return { value: this.sampleLineOffset() };
      case 'gps.x':
        return { value: Math.round(this.x * 1000) / 10 };
      case 'gps.y':
        return { value: Math.round(this.y * 1000) / 10 };
      case 'gps.angle': {
        const deg = ((this.headingRad * 180) / Math.PI) % 360;
        return { value: deg < 0 ? deg + 360 : deg };
      }
      case 'mission.active':
        return { value: this.missionActive };
      case 'key.pressed': {
        const key = String(args[0] ?? '').toUpperCase();
        return { value: this.pressedKeys.has(key) };
      }
      case 'key.just_pressed': {
        const key = String(args[0] ?? '').toUpperCase();
        return { value: this.justPressedKeys.has(key) };
      }
    }
  }

  step(dtSec: number): void {
    if (dtSec <= 0) return;
    const hasBattery = this.batteryRemaining > 0;
    const slipZone = this.isOnSlipZone();

    // Cooldowns & blocking lift progression
    if (this.catapultCooldownSec > 0) {
      this.catapultCooldownSec = Math.max(0, this.catapultCooldownSec - dtSec);
    }
    if (hasBattery && this.liftRemainingSec > 0) {
      this.liftRemainingSec = Math.max(0, this.liftRemainingSec - dtSec);
      const targetCm = this.liftTargetLevel * LIFT_CM_PER_LEVEL;
      const cmStep = (LIFT_CM_PER_LEVEL / LIFT_STEP_TIME_SEC) * dtSec;
      if (Math.abs(targetCm - this.liftVisualCm) <= cmStep) {
        this.liftVisualCm = targetCm;
      } else {
        this.liftVisualCm += Math.sign(targetCm - this.liftVisualCm) * cmStep;
      }
      // Update physical clearance tier progressively while lift carriage travels
      this.liftLevel = clamp(Math.floor((this.liftVisualCm + 3) / LIFT_CM_PER_LEVEL), 0, 2);
      if (this.liftRemainingSec === 0) {
        this.liftLevel = this.liftTargetLevel;
        this.liftVisualCm = this.liftLevel * LIFT_CM_PER_LEVEL;
      }
    }

    // 0. Advance airborne catapult projectiles & in-robot cargo animations
    this.stepProjectiles(dtSec);
    for (const item of this.cargoQueue) {
      if (item.progress < 1) {
        const duration = item.mode === 'catapult' ? CATAPULT_TRANSFER_SEC : BAY_TRANSFER_SEC;
        item.progress = Math.min(1, item.progress + dtSec / duration);
      }
    }

    // 1. Angular turn progression (slows slightly when linear slide lift is raised)
    const turnActive = hasBattery && Math.abs(this.turnRemainingRad) > 1e-6;
    if (turnActive) {
      const liftPenalty = this.liftLevel > 0 ? 0.78 : 1.0;
      const turnRateRad = ((this.stats.turnRateDps * liftPenalty) * Math.PI) / 180;
      const stepRad = Math.min(Math.abs(this.turnRemainingRad), turnRateRad * dtSec);
      const signed = Math.sign(this.turnRemainingRad) * stepRad;
      this.headingRad += signed;
      this.turnRemainingRad -= signed;
      if (Math.abs(this.turnRemainingRad) <= 1e-6) this.turnRemainingRad = 0;
    }

    // 2. Velocity integration (per-drivetrain feel + grip vs slip-zone drift)
    const fx = Math.cos(this.headingRad);
    const fy = Math.sin(this.headingRad);
    const rx = Math.sin(this.headingRad);
    const ry = -Math.cos(this.headingRad);

    // Pivot cleanly in place while executing a blocking wheels.turn() command
    const pauseLinearForTurn = turnActive && !this.manualDriveMode;
    const effDrive = hasBattery && !pauseLinearForTurn ? this.driveCmd : 0;
    const effStrafe = hasBattery && !pauseLinearForTurn && this.stats.holonomic ? this.strafeCmd : 0;
    const targetVx = (fx * effDrive + rx * effStrafe) * this.stats.maxSpeed;
    const targetVy = (fy * effDrive + ry * effStrafe) * this.stats.maxSpeed;

    const drivetrainFeel =
      this.config.drivetrain === 'grip'
        ? { accelMul: 1.12, brakeMul: 1.25 }
        : this.config.drivetrain === 'omni'
          ? { accelMul: 1.04, brakeMul: 0.72 }
          : this.config.drivetrain === 'mecanum'
            ? { accelMul: 0.94, brakeMul: 0.8 }
            : { accelMul: 0.78, brakeMul: 1.45 };

    const isBrakingOrReversing =
      (effDrive === 0 && effStrafe === 0) ||
      this.vx * targetVx + this.vy * targetVy < -1e-4;

    let accelScale: number;
    if (slipZone && this.stats.traction < 1) {
      accelScale = this.stats.traction * SLIP_ACCEL_SCALE;
    } else if (isBrakingOrReversing) {
      accelScale = BRAKE_ACCEL_SCALE * drivetrainFeel.brakeMul;
    } else {
      accelScale = NORMAL_ACCEL_SCALE * drivetrainFeel.accelMul;
    }
    const maxDv = this.stats.acceleration * accelScale * dtSec;
    const dvx = targetVx - this.vx;
    const dvy = targetVy - this.vy;
    const dvLen = Math.hypot(dvx, dvy);
    if (dvLen <= maxDv) {
      this.vx = targetVx;
      this.vy = targetVy;
    } else if (dvLen > 1e-9) {
      this.vx += (dvx / dvLen) * maxDv;
      this.vy += (dvy / dvLen) * maxDv;
    }

    this.x += this.vx * dtSec;
    this.y += this.vy * dtSec;

    // 3. Multi-pass zero-clipping compound OBB & object collision solver
    const contactsNow = new Set<string>();
    const profile = this.getColliderProfile();
    for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
      this.updateHeldObject();
      this.resolveRobotWallCollisions(contactsNow, profile);
      this.resolveRobotObstaclesAndGoals(contactsNow, profile);
      this.resolveRobotObjectCollisions(contactsNow, profile);
      this.resolveObjectsEnvironmentAndPairs();
      this.resolveRobotWallCollisions(contactsNow, profile);
    }
    this.resolveObjectsEnvironmentAndPairs();
    this.pushRobotOutOfObjects(profile);
    this.resolveRobotWallCollisions(contactsNow, profile);
    this.updateHeldObject();
    this.settleStackedObjects();

    for (const contact of contactsNow) {
      if (!this.activeContacts.has(contact)) {
        this.collisions++;
      }
    }
    this.activeContacts = contactsNow;

    // 4. Manipulator updates
    this.updateHeldObject();
    if (hasBattery && this.intakeActive) {
      this.sweepCubes();
    }
    if (hasBattery && this.magnetActive && this.magnetLowered && this.heldObjectId === null) {
      this.grabMagneticItem();
    }

    // 5. Battery drain (skipped when infiniteBattery is enabled for Sandbox)
    if (hasBattery && !this.arena.infiniteBattery) {
      const motorLoad = Math.min(1.5, Math.abs(effDrive) + Math.abs(effStrafe) + (turnActive ? 0.5 : 0));
      const toolLoad =
        this.intakeActive || this.clawClosed || this.magnetActive
          ? this.stats.toolActiveDrawPerSec
          : 0;
      const rawDraw = BASE_IDLE_DRAW_PER_SEC + motorLoad * BASE_DRIVE_DRAW_PER_SEC + toolLoad;
      const drain = rawDraw * this.stats.batteryDrawMultiplier * dtSec;
      this.batteryRemaining = Math.max(0, this.batteryRemaining - drain);
      if (this.batteryRemaining === 0) {
        this.intakeActive = false;
      }
    }

    // 6. Time, ghost trail, edge-triggered keys
    this.elapsedTime += dtSec;
    const lastGhost = this.ghostTrail[this.ghostTrail.length - 1];
    if (
      !lastGhost ||
      Math.hypot(this.x - lastGhost.x, this.y - lastGhost.y) >= GHOST_MIN_DIST_M ||
      Math.abs(this.headingRad - lastGhost.headingRad) >= GHOST_MIN_ANGLE_RAD
    ) {
      this.ghostTrail.push({
        x: this.x,
        y: this.y,
        headingRad: this.headingRad,
        timeSec: this.elapsedTime,
      });
    }

    this.justPressedKeys.clear();
  }

  getTelemetry(): Telemetry {
    const used = this.stats.batteryMax - this.batteryRemaining;
    return {
      elapsedTime: this.elapsedTime,
      batteryUsedPct: this.stats.batteryMax > 0 ? (used / this.stats.batteryMax) * 100 : 0,
      batteryRemaining: this.batteryRemaining,
      collisions: this.collisions,
      lineCount: this.lineCount,
    };
  }

  getGhostTrail(): readonly GhostWaypoint[] {
    return this.ghostTrail;
  }

  getRobotSnapshot(): RobotSnapshot {
    return {
      x: this.x,
      y: this.y,
      headingRad: this.headingRad,
      vx: this.vx,
      vy: this.vy,
      speedMps: Math.hypot(this.vx, this.vy),
      clawClosed: this.clawClosed,
      magnetActive: this.magnetActive,
      magnetLowered: this.magnetLowered,
      heldObjectId: this.heldObjectId,
      intakeActive: this.intakeActive,
      intakeCount: this.collectedCubeIds.length,
      cargoItems: this.cargoQueue.map((c) => ({ ...c })),
      catapultReady: this.catapultCooldownSec <= 0,
      liftLevel: this.liftLevel,
      liftHeightCm: Math.round(this.liftVisualCm),
      liftVisualCm: this.liftVisualCm,
      onSlipZone: this.isOnSlipZone(),
      batteryRemaining: this.batteryRemaining,
      batteryMax: this.stats.batteryMax,
      turnRemainingRad: this.turnRemainingRad,
    };
  }

  getObjects(): readonly ArenaObject[] {
    return this.objects;
  }

  getProjectiles(): readonly ProjectileSnapshot[] {
    return this.projectiles.map((p) => {
      const progress = clamp(p.elapsedSec / p.durationSec, 0, 1);
      const x = p.startX + (p.targetX - p.startX) * progress;
      const y = p.startY + (p.targetY - p.startY) * progress;
      const arcHeightM = 4 * progress * (1 - progress) * CATAPULT_ARC_HEIGHT_M;
      return {
        objectId: p.objectId,
        color: p.color,
        startX: p.startX,
        startY: p.startY,
        startHeightM: p.startHeightM,
        targetX: p.targetX,
        targetY: p.targetY,
        targetHeightM: p.targetHeightM,
        x,
        y,
        progress,
        arcHeightM,
      };
    });
  }

  getSensorReadings(): SensorReadingsSnapshot {
    const dx = Math.cos(this.headingRad);
    const dy = Math.sin(this.headingRad);
    const { ox, oy, originHeightM } = this.getDistanceRayOriginWorld();
    const { distanceCm, hitHeightM } = this.raycastDistance();
    const distM = distanceCm / 100;
    const lineChannels = this.sampleLineChannels();
    const deg = ((this.headingRad * 180) / Math.PI) % 360;

    return {
      distanceCm,
      distanceRay: {
        originX: ox,
        originY: oy,
        originHeightM,
        hitX: ox + dx * distM,
        hitY: oy + dy * distM,
        hitHeightM,
      },
      color: this.sampleColorSensor(),
      colorHasObject: this.hasNearbyColorObject(),
      lineOnLine: lineChannels.left || lineChannels.center || lineChannels.right || this.isOnLegacyBlackZone(),
      lineOffset: this.sampleLineOffset(),
      lineChannels,
      gpsXCm: Math.round(this.x * 1000) / 10,
      gpsYCm: Math.round(this.y * 1000) / 10,
      gpsAngleDeg: deg < 0 ? deg + 360 : deg,
    };
  }

  getGoalScores(): Record<string, number> {
    const scores: Record<string, number> = {};
    for (const goal of this.arena.goalZones ?? []) {
      scores[goal.id] = 0;
    }
    for (const obj of this.objects) {
      if (obj.collected || obj.held || obj.inFlight) continue;
      for (const goal of this.arena.goalZones ?? []) {
        if (goal.color && goal.color !== 'any' && obj.color !== goal.color) continue;
        if (goal.kind === 'elevated_goal') {
          if (obj.scoredGoalId === goal.id && (obj.elevationLevel ?? 0) >= goal.levelRequired) {
            scores[goal.id] += 1;
          }
        } else if (goal.kind === 'catapult_basket') {
          if (obj.kind === 'heavy_crate') continue;
          const r = goal.radiusM ?? Math.min(goal.widthM, goal.heightM) / 2;
          const aboveBasketFloor = (obj.baseY ?? 0) >= (goal.baseY ?? 0) - 0.01;
          if (
            obj.scoredGoalId === goal.id ||
            obj.containedBasketId === goal.id ||
            (aboveBasketFloor && Math.hypot(obj.x - goal.x, obj.y - goal.y) <= r)
          ) {
            scores[goal.id] += 1;
          }
        } else if (pointInRect(obj.x, obj.y, goal)) {
          scores[goal.id] += 1;
        }
      }
    }
    return scores;
  }

  // ── internal helpers ────────────────────────────────────────

  private stepProjectiles(dtSec: number): void {
    if (this.projectiles.length === 0) return;
    const remaining: ActiveProjectile[] = [];
    let settlePairs = false;
    for (const proj of this.projectiles) {
      proj.elapsedSec += dtSec;
      const obj = this.objects.find((o) => o.id === proj.objectId);
      if (proj.elapsedSec >= proj.durationSec) {
        if (obj) {
          obj.inFlight = false;
          obj.x = clamp(proj.targetX, obj.radiusM, this.arena.widthM - obj.radiusM);
          obj.y = clamp(proj.targetY, obj.radiusM, this.arena.heightM - obj.radiusM);
          if (proj.capturedBasketId) {
            const basket = (this.arena.goalZones ?? []).find((g) => g.id === proj.capturedBasketId);
            obj.containedBasketId = proj.capturedBasketId;
            obj.baseY = proj.targetHeightM;
            obj.elevationLevel = basket?.levelRequired ?? 0;
            const colorMatch =
              !basket || !basket.color || basket.color === 'any' || basket.color === obj.color;
            obj.scoredGoalId = colorMatch ? proj.capturedBasketId : null;
            this.resolveObjectStatic(obj);
            settlePairs = true;
          } else {
            obj.containedBasketId = null;
            obj.baseY = 0;
            obj.scoredGoalId = this.findLandingGoalId(obj.x, obj.y, obj.color);
            if (obj.scoredGoalId) {
              const goal = (this.arena.goalZones ?? []).find((g) => g.id === obj.scoredGoalId);
              if (goal) {
                obj.elevationLevel = goal.levelRequired;
                if (goal.kind === 'catapult_basket') {
                  obj.containedBasketId = goal.id;
                  obj.baseY = (goal.baseY ?? 0) + CATAPULT_BASKET_BASE_TOP_M;
                  this.resolveObjectStatic(obj);
                  settlePairs = true;
                }
              }
            } else {
              this.resolveObjectStatic(obj);
              settlePairs = true;
            }
          }
        }
      } else {
        if (obj) {
          const progress = clamp(proj.elapsedSec / proj.durationSec, 0, 1);
          obj.x = proj.startX + (proj.targetX - proj.startX) * progress;
          obj.y = proj.startY + (proj.targetY - proj.startY) * progress;
        }
        remaining.push(proj);
      }
    }
    this.projectiles = remaining;
    if (settlePairs) {
      this.resolveObjectsEnvironmentAndPairs();
    }
  }

  private findLandingGoalId(
    px: number,
    py: number,
    color: Exclude<SensorColor, 'none'>
  ): string | null {
    for (const goal of this.arena.goalZones ?? []) {
      if (goal.color && goal.color !== 'any' && goal.color !== color) continue;
      if (goal.kind === 'catapult_basket') {
        const r = goal.radiusM ?? Math.min(goal.widthM, goal.heightM) / 2;
        if (Math.hypot(px - goal.x, py - goal.y) <= r) return goal.id;
      } else if (goal.kind === 'floor_zone' && pointInRect(px, py, goal)) {
        return goal.id;
      }
    }
    return null;
  }

  private isOnSlipZone(): boolean {
    return (this.arena.surfaceZones ?? []).some((zone) => pointInRect(this.x, this.y, zone));
  }

  private getColliderProfile(): RobotColliderProfile {
    return getRobotColliderProfile(this.config, {
      clawClosed: this.clawClosed,
      holding: this.heldObjectId !== null,
      liftLevel: this.liftLevel,
    });
  }

  private getHeldForwardOffsetM(profile: RobotColliderProfile, radiusM: number): number {
    if (this.config.frontTool === 'servo_claw' && profile.clawPocket) {
      return profile.clawPocket.gripFwdM;
    }
    if (this.config.frontTool === 'magnetic_picker' && profile.magnetDisc) {
      return profile.magnetDisc.discFwdM;
    }
    return profile.maxFwdM + radiusM + 0.02;
  }

  private getRobotWorldOBBs(
    profile: RobotColliderProfile,
    options?: {
      readonly excludeRole?: LocalColliderBox['role'];
    }
  ): WorldOBB[] {
    const out: WorldOBB[] = [];
    for (const box of profile.colliders) {
      if (options?.excludeRole && box.role === options.excludeRole) continue;
      out.push(localBoxToWorldOBB(this.x, this.y, this.headingRad, box));
    }
    return out;
  }

  private resolveObjectAgainstObjOrBox(
    obj: ArenaObject,
    obb: WorldOBB
  ): MtvResult {
    if (isBoxPiece(obj.kind)) {
      return resolveOBBOBB(objectAsWorldOBB(obj), obb);
    }
    return resolveCircleWorldOBB(obj.x, obj.y, obj.radiusM, obb);
  }

  private resolveObjectStatic(obj: ArenaObject): void {
    const ext = objectHalfExtentM(obj);
    obj.x = clamp(obj.x, ext, this.arena.widthM - ext);
    obj.y = clamp(obj.y, ext, this.arena.heightM - ext);

    if (obj.containedBasketId) {
      const basket = (this.arena.goalZones ?? []).find((g) => g.id === obj.containedBasketId);
      if (basket) {
        const basketR = basket.radiusM ?? Math.min(basket.widthM, basket.heightM) / 2;
        const innerR = Math.max(0.04, basketR * 0.8 - obj.radiusM);
        const dx = obj.x - basket.x;
        const dy = obj.y - basket.y;
        const dist = Math.hypot(dx, dy);
        if (dist > innerR && dist > 1e-9) {
          obj.x = basket.x + (dx / dist) * innerR;
          obj.y = basket.y + (dy / dist) * innerR;
        }
      }
      return;
    }

    for (const obs of this.arena.obstacles ?? []) {
      const obsOBB = zoneToWorldOBB(obs, obs.rotationRad ?? 0);
      const res = this.resolveObjectAgainstObjOrBox(obj, obsOBB);
      if (res.hit) {
        obj.x += res.mtvX;
        obj.y += res.mtvY;
      }
    }

    const objBot = obj.baseY ?? 0;
    const objTop = objBot + objectPhysicalHeight(obj.kind, obj.radiusM);

    for (const goal of this.arena.goalZones ?? []) {
      const goalBot = goal.baseY ?? 0;
      if (objTop <= goalBot + 0.01) continue;
      if (goal.kind === 'elevated_goal') {
        const goalOBB = zoneToWorldOBB(goal, 0);
        const res = this.resolveObjectAgainstObjOrBox(obj, goalOBB);
        if (res.hit) {
          obj.x += res.mtvX;
          obj.y += res.mtvY;
        }
      } else if (goal.kind === 'catapult_basket') {
        const basketR = goal.radiusM ?? Math.min(goal.widthM, goal.heightM) / 2;
        if (isBoxPiece(obj.kind)) {
          const res = resolveCircleWorldOBB(goal.x, goal.y, basketR, objectAsWorldOBB(obj));
          if (res.hit) {
            obj.x -= res.mtvX;
            obj.y -= res.mtvY;
          }
        } else {
          const dx = obj.x - goal.x;
          const dy = obj.y - goal.y;
          const dist = Math.hypot(dx, dy);
          const minDist = basketR + obj.radiusM;
          if (dist < minDist) {
            const nx = dist > 1e-9 ? dx / dist : 1;
            const ny = dist > 1e-9 ? dy / dist : 0;
            obj.x = goal.x + nx * minDist;
            obj.y = goal.y + ny * minDist;
          }
        }
      }
    }

    obj.x = clamp(obj.x, ext, this.arena.widthM - ext);
    obj.y = clamp(obj.y, ext, this.arena.heightM - ext);
  }

  private resolveRobotWallCollisions(
    contacts: Set<string>,
    profile: RobotColliderProfile
  ): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const obb of this.getRobotWorldOBBs(profile)) {
      const b = obbBounds(obb);
      if (b.minX < minX) minX = b.minX;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxY > maxY) maxY = b.maxY;
    }

    if (this.heldObjectId && this.liftLevel === 0) {
      const held = this.objects.find((o) => o.id === this.heldObjectId);
      if (held) {
        const fwd = this.getHeldForwardOffsetM(profile, held.radiusM);
        const hx = this.x + Math.cos(this.headingRad) * fwd;
        const hy = this.y + Math.sin(this.headingRad) * fwd;
        const ext = objectHalfExtentM(held);
        minX = Math.min(minX, hx - ext);
        maxX = Math.max(maxX, hx + ext);
        minY = Math.min(minY, hy - ext);
        maxY = Math.max(maxY, hy + ext);
      }
    }

    if (minX < 0) {
      this.x -= minX;
      if (this.vx < 0) this.vx = 0;
      contacts.add('wall:left');
    } else if (maxX > this.arena.widthM) {
      this.x -= maxX - this.arena.widthM;
      if (this.vx > 0) this.vx = 0;
      contacts.add('wall:right');
    }

    if (minY < 0) {
      this.y -= minY;
      if (this.vy < 0) this.vy = 0;
      contacts.add('wall:bottom');
    } else if (maxY > this.arena.heightM) {
      this.y -= maxY - this.arena.heightM;
      if (this.vy > 0) this.vy = 0;
      contacts.add('wall:top');
    }
  }

  private resolveRobotObstaclesAndGoals(
    contacts: Set<string>,
    profile: RobotColliderProfile
  ): void {
    const obbs = this.getRobotWorldOBBs(profile);

    for (const obs of this.arena.obstacles ?? []) {
      const obsOBB = zoneToWorldOBB(obs, obs.rotationRad ?? 0);
      for (const box of profile.colliders) {
        const rOBB = localBoxToWorldOBB(this.x, this.y, this.headingRad, box);
        const res = resolveOBBOBB(rOBB, obsOBB);
        if (res.hit) {
          this.x += res.mtvX;
          this.y += res.mtvY;
          const vn = this.vx * res.nx + this.vy * res.ny;
          if (vn < 0) {
            this.vx -= vn * res.nx;
            this.vy -= vn * res.ny;
          }
          contacts.add(`obstacle:${obs.id}`);
        }
      }
    }

    for (const goal of this.arena.goalZones ?? []) {
      if (goal.kind === 'elevated_goal') {
        const goalOBB = zoneToWorldOBB(goal, 0);
        for (const box of profile.colliders) {
          if (box.role === 'tool_lifted' && this.liftLevel > 0) continue;
          const rOBB = localBoxToWorldOBB(this.x, this.y, this.headingRad, box);
          const res = resolveOBBOBB(rOBB, goalOBB);
          if (res.hit) {
            this.x += res.mtvX;
            this.y += res.mtvY;
            const vn = this.vx * res.nx + this.vy * res.ny;
            if (vn < 0) {
              this.vx -= vn * res.nx;
              this.vy -= vn * res.ny;
            }
            contacts.add(`goal:${goal.id}`);
          }
        }
      } else if (goal.kind === 'catapult_basket') {
        const r = goal.radiusM ?? Math.min(goal.widthM, goal.heightM) / 2;
        for (const box of profile.colliders) {
          const rOBB = localBoxToWorldOBB(this.x, this.y, this.headingRad, box);
          const res = resolveCircleWorldOBB(goal.x, goal.y, r, rOBB);
          if (res.hit) {
            this.x -= res.mtvX;
            this.y -= res.mtvY;
            const vn = this.vx * -res.nx + this.vy * -res.ny;
            if (vn < 0) {
              this.vx -= vn * -res.nx;
              this.vy -= vn * -res.ny;
            }
            contacts.add(`goal:${goal.id}`);
          }
        }
      }
    }

    // Keep low-held objects from clipping into static obstacles or goal stands
    if (this.heldObjectId && this.liftLevel === 0) {
      const held = this.objects.find((o) => o.id === this.heldObjectId);
      if (held) {
        const fwd = this.getHeldForwardOffsetM(profile, held.radiusM);
        const fx = Math.cos(this.headingRad);
        const fy = Math.sin(this.headingRad);
        held.x = this.x + fx * fwd;
        held.y = this.y + fy * fwd;
        const origX = held.x;
        const origY = held.y;
        this.resolveObjectStatic(held);
        const corrX = held.x - origX;
        const corrY = held.y - origY;
        if (Math.abs(corrX) > 1e-6 || Math.abs(corrY) > 1e-6) {
          this.x += corrX;
          this.y += corrY;
          const norm = Math.hypot(corrX, corrY);
          const nx = corrX / norm;
          const ny = corrY / norm;
          const vn = this.vx * nx + this.vy * ny;
          if (vn < 0) {
            this.vx -= vn * nx;
            this.vy -= vn * ny;
          }
        }
      }
    }

    void obbs;
  }

  private resolveRobotObjectCollisions(
    contacts: Set<string>,
    profile: RobotColliderProfile
  ): void {
    const canPushHeavy = this.stats.pushPower >= HEAVY_CRATE_PUSH_POWER;
    const capacity = this.stats.cargoCapacity;
    const cargoFull = this.collectedCubeIds.length >= capacity;

    for (const obj of this.objects) {
      if (obj.collected || obj.held || obj.inFlight || obj.containedBasketId || (obj.elevationLevel ?? 0) > 0) continue;
      if ((obj.baseY ?? 0) > 0.16) continue;

      const intakeCanSwallow =
        this.intakeActive &&
        !cargoFull &&
        (obj.kind === 'ball' || obj.kind === 'cube');

      for (const box of profile.colliders) {
        if (box.role === 'intake_drum' && intakeCanSwallow) continue;
        if (box.role === 'tool_lifted' && this.liftLevel > 0) continue;

        const rOBB = localBoxToWorldOBB(this.x, this.y, this.headingRad, box);
        const res = this.resolveObjectAgainstObjOrBox(obj, rOBB);
        if (!res.hit) continue;

        if (obj.kind === 'heavy_crate' && !canPushHeavy) {
          this.x -= res.mtvX;
          this.y -= res.mtvY;
          const vn = this.vx * res.nx + this.vy * res.ny;
          if (vn > 0) {
            this.vx -= 1.35 * vn * res.nx;
            this.vy -= 1.35 * vn * res.ny;
          }
          contacts.add(`object:${obj.id}`);
        } else {
          obj.x += res.mtvX;
          obj.y += res.mtvY;
          this.resolveObjectStatic(obj);
          this.resolveObjectsEnvironmentAndPairs();

          // If object is pinned against a wall, obstacle, or another object, push robot back cleanly
          const recheckOBB = localBoxToWorldOBB(this.x, this.y, this.headingRad, box);
          const recheck = this.resolveObjectAgainstObjOrBox(obj, recheckOBB);
          if (recheck.hit) {
            this.x -= recheck.mtvX;
            this.y -= recheck.mtvY;
            const vn = this.vx * recheck.nx + this.vy * recheck.ny;
            if (vn > 0) {
              this.vx -= vn * recheck.nx;
              this.vy -= vn * recheck.ny;
            }
          }
        }
      }
    }

    // Low-held object (liftLevel === 0) must push loose ground objects cleanly with zero clipping
    if (this.heldObjectId && this.liftLevel === 0) {
      const held = this.objects.find((o) => o.id === this.heldObjectId);
      if (held) {
        this.updateHeldObject();
        for (const other of this.objects) {
          if (
            other.id === held.id ||
            other.collected ||
            other.held ||
            other.inFlight ||
            other.containedBasketId ||
            (other.elevationLevel ?? 0) > 0 ||
            (other.baseY ?? 0) > 0.16
          ) {
            continue;
          }
          const res = this.resolvePairMtv(other, held);
          if (!res.hit) continue;

          if (other.kind === 'heavy_crate' && !canPushHeavy) {
            this.x -= res.mtvX;
            this.y -= res.mtvY;
            this.updateHeldObject();
            const norm = Math.hypot(res.mtvX, res.mtvY) || 1;
            const nx = res.mtvX / norm;
            const ny = res.mtvY / norm;
            const vn = this.vx * nx + this.vy * ny;
            if (vn > 0) {
              this.vx -= 1.35 * vn * nx;
              this.vy -= 1.35 * vn * ny;
            }
            contacts.add(`object:${other.id}`);
          } else {
            other.x += res.mtvX;
            other.y += res.mtvY;
            this.resolveObjectStatic(other);
            this.resolveObjectsEnvironmentAndPairs();
            const recheck = this.resolvePairMtv(other, held);
            if (recheck.hit) {
              this.x -= recheck.mtvX;
              this.y -= recheck.mtvY;
              this.updateHeldObject();
              const norm = Math.hypot(recheck.mtvX, recheck.mtvY) || 1;
              const nx = recheck.mtvX / norm;
              const ny = recheck.mtvY / norm;
              const vn = this.vx * nx + this.vy * ny;
              if (vn > 0) {
                this.vx -= vn * nx;
                this.vy -= vn * ny;
              }
            }
          }
        }
      }
    }
  }

  private resolvePairMtv(
    a: ArenaObject,
    b: ArenaObject
  ): { hit: boolean; mtvX: number; mtvY: number } {
    const aIsBox = isBoxPiece(a.kind);
    const bIsBox = isBoxPiece(b.kind);

    if (aIsBox && bIsBox) {
      const res = resolveOBBOBB(objectAsWorldOBB(a), objectAsWorldOBB(b));
      return res.hit ? { hit: true, mtvX: res.mtvX, mtvY: res.mtvY } : { hit: false, mtvX: 0, mtvY: 0 };
    }
    if (!aIsBox && bIsBox) {
      const res = resolveCircleWorldOBB(a.x, a.y, a.radiusM, objectAsWorldOBB(b));
      return res.hit ? { hit: true, mtvX: res.mtvX, mtvY: res.mtvY } : { hit: false, mtvX: 0, mtvY: 0 };
    }
    if (aIsBox && !bIsBox) {
      const res = resolveCircleWorldOBB(b.x, b.y, b.radiusM, objectAsWorldOBB(a));
      return res.hit ? { hit: true, mtvX: -res.mtvX, mtvY: -res.mtvY } : { hit: false, mtvX: 0, mtvY: 0 };
    }
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.radiusM + b.radiusM;
    if (dist >= minDist) return { hit: false, mtvX: 0, mtvY: 0 };
    const nx = dist > 1e-9 ? dx / dist : 1;
    const ny = dist > 1e-9 ? dy / dist : 0;
    const push = minDist - dist;
    return { hit: true, mtvX: nx * push, mtvY: ny * push };
  }

  private pushRobotOutOfObjects(profile: RobotColliderProfile): void {
    const capacity = this.stats.cargoCapacity;
    const cargoFull = this.collectedCubeIds.length >= capacity;

    for (const obj of this.objects) {
      if (obj.collected || obj.held || obj.inFlight || obj.containedBasketId || (obj.elevationLevel ?? 0) > 0) continue;
      if ((obj.baseY ?? 0) > 0.16) continue;
      const intakeCanSwallow =
        this.intakeActive &&
        !cargoFull &&
        (obj.kind === 'ball' || obj.kind === 'cube');

      for (const box of profile.colliders) {
        if (box.role === 'intake_drum' && intakeCanSwallow) continue;
        if (box.role === 'tool_lifted' && this.liftLevel > 0) continue;
        const rOBB = localBoxToWorldOBB(this.x, this.y, this.headingRad, box);
        const res = this.resolveObjectAgainstObjOrBox(obj, rOBB);
        if (res.hit) {
          this.x -= res.mtvX;
          this.y -= res.mtvY;
          const vn = this.vx * res.nx + this.vy * res.ny;
          if (vn > 0) {
            this.vx -= vn * res.nx;
            this.vy -= vn * res.ny;
          }
        }
      }
    }

    if (this.heldObjectId && this.liftLevel === 0) {
      const held = this.objects.find((o) => o.id === this.heldObjectId);
      if (held) {
        this.updateHeldObject();
        for (const other of this.objects) {
          if (
            other.id === held.id ||
            other.collected ||
            other.held ||
            other.inFlight ||
            other.containedBasketId ||
            (other.elevationLevel ?? 0) > 0 ||
            (other.baseY ?? 0) > 0.16
          ) {
            continue;
          }
          const res = this.resolvePairMtv(other, held);
          if (res.hit) {
            this.x -= res.mtvX;
            this.y -= res.mtvY;
            this.updateHeldObject();
            const norm = Math.hypot(res.mtvX, res.mtvY) || 1;
            const nx = res.mtvX / norm;
            const ny = res.mtvY / norm;
            const vn = this.vx * nx + this.vy * ny;
            if (vn > 0) {
              this.vx -= vn * nx;
              this.vy -= vn * ny;
            }
          }
        }
      }
    }
  }

  private resolveObjectsEnvironmentAndPairs(): void {
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < this.objects.length; i++) {
        const a = this.objects[i];
        if (a.collected || a.held || a.inFlight || (a.elevationLevel ?? 0) > 0) continue;
        if (!a.containedBasketId && (a.baseY ?? 0) > 0.16) continue;
        const aBot = a.baseY ?? 0;
        const aTop = aBot + objectPhysicalHeight(a.kind, a.radiusM);

        for (let j = i + 1; j < this.objects.length; j++) {
          const b = this.objects[j];
          if (b.collected || b.held || b.inFlight || (b.elevationLevel ?? 0) > 0) continue;
          if (!b.containedBasketId && (b.baseY ?? 0) > 0.16) continue;
          if ((a.containedBasketId ?? null) !== (b.containedBasketId ?? null)) continue;
          const bBot = b.baseY ?? 0;
          const bTop = bBot + objectPhysicalHeight(b.kind, b.radiusM);
          if (aTop <= bBot + 0.01 || bTop <= aBot + 0.01) continue;

          const res = this.resolvePairMtv(a, b);
          if (!res.hit) continue;
          const { mtvX, mtvY } = res;

          if (a.kind === 'heavy_crate' && b.kind !== 'heavy_crate') {
            b.x -= mtvX;
            b.y -= mtvY;
            this.resolveObjectStatic(b);
          } else if (b.kind === 'heavy_crate' && a.kind !== 'heavy_crate') {
            a.x += mtvX;
            a.y += mtvY;
            this.resolveObjectStatic(a);
          } else {
            const origBX = b.x;
            const origBY = b.y;
            b.x -= mtvX * 0.5;
            b.y -= mtvY * 0.5;
            this.resolveObjectStatic(b);
            const actualBX = b.x - origBX;
            const actualBY = b.y - origBY;
            // Any motion of `b` blocked by a wall/obstacle gets pushed back onto `a`
            a.x += mtvX + actualBX;
            a.y += mtvY + actualBY;
            this.resolveObjectStatic(a);
          }
        }

        this.resolveObjectStatic(a);
      }
    }
  }

  private settleStackedObjects(): void {
    const byHeight = [...this.objects].sort((u, v) => (u.baseY ?? 0) - (v.baseY ?? 0));
    for (const obj of byHeight) {
      if (
        obj.collected ||
        obj.held ||
        obj.inFlight ||
        obj.containedBasketId ||
        (obj.elevationLevel ?? 0) > 0
      ) {
        continue;
      }
      const curBase = obj.baseY ?? 0;
      if (curBase <= 0.025) continue;
      const hasSupport = byHeight.some((other) => {
        if (other.id === obj.id || other.collected || other.held || other.inFlight) return false;
        const otherTop = (other.baseY ?? 0) + objectPhysicalHeight(other.kind, other.radiusM);
        return (
          Math.abs(otherTop - curBase) <= 0.03 &&
          Math.hypot(obj.x - other.x, obj.y - other.y) <= obj.radiusM + other.radiusM + 0.04
        );
      });
      if (!hasSupport) {
        obj.baseY = 0;
      }
    }
  }

  private toRobotLocal(px: number, py: number): { fwd: number; lat: number } {
    const fx = Math.cos(this.headingRad);
    const fy = Math.sin(this.headingRad);
    const lx = -fy;
    const ly = fx;
    const dx = px - this.x;
    const dy = py - this.y;
    return {
      fwd: dx * fx + dy * fy,
      lat: dx * lx + dy * ly,
    };
  }

  private grabWithClaw(): boolean {
    this.clawClosed = true;
    if (this.heldObjectId !== null) return true;
    const profile = this.getColliderProfile();
    const pocket = profile.clawPocket;
    if (!pocket) return false;

    const allowedKinds: readonly ArenaObjectKind[] = ['game_cube', 'ball', 'cube', 'energy_core'];
    const liftBaseM = this.liftLevel * 0.15;

    let best: ArenaObject | null = null;
    let bestScore = Infinity;
    for (const obj of this.objects) {
      if (!allowedKinds.includes(obj.kind) || obj.held || obj.collected || obj.inFlight) continue;
      if (Math.abs((obj.baseY ?? 0) - liftBaseM) > 0.24) continue;
      const { fwd, lat } = this.toRobotLocal(obj.x, obj.y);
      if (
        fwd < pocket.minFwd ||
        fwd > pocket.maxFwd + obj.radiusM ||
        Math.abs(lat) > pocket.maxAbsLat
      ) {
        continue;
      }
      const score = Math.hypot(fwd - pocket.gripFwdM, lat);
      if (score < bestScore) {
        bestScore = score;
        best = obj;
      }
    }

    if (!best) return false;
    best.held = true;
    best.baseY = 0;
    best.scoredGoalId = null;
    best.elevationLevel = 0;
    this.heldObjectId = best.id;
    this.updateHeldObject();
    return true;
  }

  private grabMagneticItem(): boolean {
    if (!this.magnetLowered) return false;
    if (this.heldObjectId !== null) return true;
    const profile = this.getColliderProfile();
    const disc = profile.magnetDisc;
    if (!disc) return false;

    const allowedKinds: readonly ArenaObjectKind[] = ['metal_cube', 'energy_core'];
    const liftBaseM = this.liftLevel * 0.15;
    const discX = this.x + Math.cos(this.headingRad) * disc.discFwdM;
    const discY = this.y + Math.sin(this.headingRad) * disc.discFwdM;

    let best: ArenaObject | null = null;
    let bestDist = Infinity;
    for (const obj of this.objects) {
      if (!allowedKinds.includes(obj.kind) || obj.held || obj.collected || obj.inFlight) continue;
      if (Math.abs((obj.baseY ?? 0) - liftBaseM) > 0.24) continue;
      const d = Math.hypot(obj.x - discX, obj.y - discY);
      if (d <= disc.discRadiusM + obj.radiusM * 0.85 && d < bestDist) {
        bestDist = d;
        best = obj;
      }
    }

    if (!best) return false;
    best.held = true;
    best.baseY = 0;
    best.scoredGoalId = null;
    best.elevationLevel = 0;
    this.heldObjectId = best.id;
    this.updateHeldObject();
    return true;
  }

  private releaseHeldObject(): void {
    this.clawClosed = false;
    if (!this.heldObjectId) return;
    const obj = this.objects.find((o) => o.id === this.heldObjectId);
    if (obj) {
      obj.held = false;
      const profile = this.getColliderProfile();
      const offset = this.getHeldForwardOffsetM(profile, obj.radiusM);
      const ext = objectHalfExtentM(obj);
      const tipX = clamp(this.x + Math.cos(this.headingRad) * offset, ext, this.arena.widthM - ext);
      const tipY = clamp(this.y + Math.sin(this.headingRad) * offset, ext, this.arena.heightM - ext);

      let placedGoal: GoalZone | null = null;
      if (this.liftLevel > 0) {
        for (const goal of this.arena.goalZones ?? []) {
          if (goal.kind !== 'elevated_goal' || goal.levelRequired > this.liftLevel) continue;
          if (goal.color && goal.color !== 'any' && obj.color !== goal.color) continue;
          const expanded: RectZone = {
            x: goal.x,
            y: goal.y,
            widthM: goal.widthM + 0.26,
            heightM: goal.heightM + 0.26,
          };
          if (pointInRect(tipX, tipY, expanded)) {
            placedGoal = goal;
            break;
          }
        }
      }

      if (placedGoal) {
        obj.x = clamp(
          tipX,
          placedGoal.x - placedGoal.widthM / 2 + ext,
          placedGoal.x + placedGoal.widthM / 2 - ext
        );
        obj.y = clamp(
          tipY,
          placedGoal.y - placedGoal.heightM / 2 + ext,
          placedGoal.y + placedGoal.heightM / 2 - ext
        );
        const goalDeckH = placedGoal.deckHeightM ?? (placedGoal.levelRequired === 2 ? 0.34 : 0.18);
        obj.baseY = (placedGoal.baseY ?? 0) + goalDeckH;
        obj.elevationLevel = placedGoal.levelRequired;
        obj.scoredGoalId = placedGoal.id;
      } else {
        obj.x = tipX;
        obj.y = tipY;
        obj.baseY = 0;
        obj.elevationLevel = 0;
        this.resolveObjectStatic(obj);
        obj.scoredGoalId = this.findLandingGoalId(obj.x, obj.y, obj.color);
      }
    }
    this.heldObjectId = null;
  }

  private updateHeldObject(): void {
    if (!this.heldObjectId) return;
    const obj = this.objects.find((o) => o.id === this.heldObjectId);
    if (!obj) {
      this.heldObjectId = null;
      return;
    }
    const profile = this.getColliderProfile();
    const offset = this.getHeldForwardOffsetM(profile, obj.radiusM);
    const ext = objectHalfExtentM(obj);
    obj.x = clamp(this.x + Math.cos(this.headingRad) * offset, ext, this.arena.widthM - ext);
    obj.y = clamp(this.y + Math.sin(this.headingRad) * offset, ext, this.arena.heightM - ext);
  }

  private sweepCubes(): void {
    const capacity = this.stats.cargoCapacity;
    if (this.collectedCubeIds.length >= capacity) return;
    const profile = this.getColliderProfile();
    const mouth = profile.intakeMouth;
    if (!mouth) return;

    const mode: 'bay' | 'catapult' =
      this.config.topTool === 'catapult_launcher' ? 'catapult' : 'bay';

    for (const obj of this.objects) {
      if (this.collectedCubeIds.length >= capacity) break;
      if ((obj.kind !== 'cube' && obj.kind !== 'ball') || obj.collected || obj.held || obj.inFlight) continue;
      if ((obj.elevationLevel ?? 0) > 0 || (obj.baseY ?? 0) > 0.14) continue;

      const { fwd, lat } = this.toRobotLocal(obj.x, obj.y);
      if (
        fwd + obj.radiusM < mouth.minFwd ||
        fwd - obj.radiusM > mouth.maxFwd ||
        Math.abs(lat) > mouth.maxAbsLat
      ) {
        continue;
      }

      obj.collected = true;
      obj.scoredGoalId = null;
      this.collectedCubeIds.push(obj.id);

      const usedSlots = new Set(this.cargoQueue.map((c) => c.slotIndex));
      let slotIndex = 0;
      while (usedSlots.has(slotIndex) && slotIndex < capacity - 1) {
        slotIndex++;
      }
      this.cargoQueue.push({
        objectId: obj.id,
        color: obj.color,
        radiusM: obj.radiusM,
        progress: 0,
        slotIndex,
        mode,
      });
    }
  }

  private launchCatapult(): boolean {
    if (this.catapultCooldownSec > 0 || this.collectedCubeIds.length === 0) return false;
    const batchSize = Math.min(2, this.collectedCubeIds.length);
    const batch = this.collectedCubeIds.splice(-batchSize, batchSize);
    this.catapultCooldownSec = CATAPULT_RELOAD_SEC;

    const profile = this.getColliderProfile();
    const fx = Math.cos(this.headingRad);
    const fy = Math.sin(this.headingRad);
    const lx = -fy;
    const ly = fx;
    const scoopFwd = profile.catapultScoopFwdM ?? -this.robotRadius;

    batch.forEach((id, idx) => {
      const cargoIdx = this.cargoQueue.findIndex((c) => c.objectId === id);
      const slotIndex = cargoIdx >= 0 ? this.cargoQueue[cargoIdx].slotIndex : idx;
      if (cargoIdx >= 0) {
        this.cargoQueue.splice(cargoIdx, 1);
      }

      const obj = this.objects.find((o) => o.id === id);
      if (obj) {
        obj.collected = false;
        obj.inFlight = true;
        obj.scoredGoalId = null;
        const slotLat = (slotIndex === 0 ? -1 : 1) * (profile.catapultBasketHalfWM * 0.48);
        const startX = clamp(
          this.x + fx * scoopFwd + lx * slotLat,
          obj.radiusM,
          this.arena.widthM - obj.radiusM
        );
        const startY = clamp(
          this.y + fy * scoopFwd + ly * slotLat,
          obj.radiusM,
          this.arena.heightM - obj.radiusM
        );
        const fanAngle = this.headingRad + (idx - (batch.length - 1) / 2) * 0.14;
        const lobDist = this.robotRadius + 1.05 + idx * 0.08;
        const rawTargetX = clamp(
          this.x + Math.cos(fanAngle) * lobDist,
          obj.radiusM,
          this.arena.widthM - obj.radiusM
        );
        const rawTargetY = clamp(
          this.y + Math.sin(fanAngle) * lobDist,
          obj.radiusM,
          this.arena.heightM - obj.radiusM
        );
        const startH = profile.catapultScoopHeightM;
        const endH = obj.radiusM;
        let targetX = rawTargetX;
        let targetY = rawTargetY;
        let targetHeightM = endH;
        let capturedBasketId: string | null = null;

        for (const goal of this.arena.goalZones ?? []) {
          if (goal.kind !== 'catapult_basket') continue;
          const basketR = goal.radiusM ?? Math.min(goal.widthM, goal.heightM) / 2;
          const basketTopY = (goal.baseY ?? 0) + CATAPULT_BASKET_HEIGHT_M;
          const arcY = (t: number) =>
            startH * (1 - t) + endH * t + 4 * t * (1 - t) * CATAPULT_ARC_HEIGHT_M;

          let tRim = 1.0;
          for (let i = 100; i <= 200; i++) {
            const t = i / 200;
            if (arcY(t) <= basketTopY) {
              tRim = t;
              break;
            }
          }
          const peakY = arcY(0.5);
          const rimX = startX + (rawTargetX - startX) * tRim;
          const rimY = startY + (rawTargetY - startY) * tRim;
          const distAtRim = Math.hypot(rimX - goal.x, rimY - goal.y);
          const distAtFloor = Math.hypot(rawTargetX - goal.x, rawTargetY - goal.y);

          const insideCatch =
            peakY >= basketTopY - 0.01 &&
            (distAtRim <= basketR + 0.02 || distAtFloor <= basketR);

          if (insideCatch) {
            capturedBasketId = goal.id;
            targetHeightM = (goal.baseY ?? 0) + CATAPULT_BASKET_BASE_TOP_M;
            const innerR = Math.max(0.04, basketR * 0.76 - obj.radiusM);
            const spread = (idx - (batch.length - 1) / 2) * obj.radiusM * 1.35;
            const entryX = distAtRim <= basketR + 0.02 ? rimX : rawTargetX;
            const entryY = distAtRim <= basketR + 0.02 ? rimY : rawTargetY;
            const dx = entryX - goal.x + lx * spread;
            const dy = entryY - goal.y + ly * spread;
            const d = Math.hypot(dx, dy);
            if (d > innerR && d > 1e-9) {
              targetX = goal.x + (dx / d) * innerR;
              targetY = goal.y + (dy / d) * innerR;
            } else {
              targetX = goal.x + dx;
              targetY = goal.y + dy;
            }
            break;
          }

          if (peakY >= basketTopY - 0.05 && distAtRim <= basketR + obj.radiusM + 0.028) {
            const outDist = basketR + obj.radiusM + 0.065;
            const dx = rimX - goal.x;
            const dy = rimY - goal.y;
            const d = Math.hypot(dx, dy);
            const nx = d > 1e-9 ? dx / d : -fx;
            const ny = d > 1e-9 ? dy / d : -fy;
            targetX = clamp(goal.x + nx * outDist, obj.radiusM, this.arena.widthM - obj.radiusM);
            targetY = clamp(goal.y + ny * outDist, obj.radiusM, this.arena.heightM - obj.radiusM);
            break;
          }
        }

        obj.x = startX;
        obj.y = startY;
        this.projectiles.push({
          objectId: obj.id,
          color: obj.color,
          startX,
          startY,
          startHeightM: startH,
          targetX,
          targetY,
          targetHeightM,
          capturedBasketId,
          durationSec: CATAPULT_FLIGHT_SEC,
          elapsedSec: 0,
        });
      }
    });
    return true;
  }

  private ejectCollectedItems(direction: 'front' | 'rear'): number {
    const count = this.collectedCubeIds.length;
    const profile = this.getColliderProfile();
    const dirSign = direction === 'front' ? 1 : -1;
    const fx = Math.cos(this.headingRad) * dirSign;
    const fy = Math.sin(this.headingRad) * dirSign;
    const rx = Math.sin(this.headingRad);
    const ry = -Math.cos(this.headingRad);
    const mouthEdge = profile.intakeMouth?.drumFrontFwdM ?? profile.maxFwdM;

    this.collectedCubeIds.forEach((id, idx) => {
      const obj = this.objects.find((o) => o.id === id);
      if (!obj) return;
      obj.collected = false;
      const forward = mouthEdge + obj.radiusM + 0.03 + Math.floor(idx / 3) * (obj.radiusM * 2.1);
      const lateral =
        ((idx % Math.min(3, count)) - (Math.min(3, count) - 1) / 2) * (obj.radiusM * 2.1);
      obj.x = clamp(this.x + fx * forward + rx * lateral, obj.radiusM, this.arena.widthM - obj.radiusM);
      obj.y = clamp(this.y + fy * forward + ry * lateral, obj.radiusM, this.arena.heightM - obj.radiusM);
      this.resolveObjectStatic(obj);
      obj.scoredGoalId = this.findLandingGoalId(obj.x, obj.y, obj.color);
    });

    this.collectedCubeIds = [];
    this.cargoQueue = [];
    return count;
  }

  private getDistanceRayOriginWorld(): { ox: number; oy: number; originHeightM: number } {
    const fx = Math.cos(this.headingRad);
    const fy = Math.sin(this.headingRad);
    const lx = -fy;
    const ly = fx;
    const eye = getDistanceSensorEyeLocalM(this.config);
    return {
      ox: this.x + fx * eye.fwdM + lx * eye.latM,
      oy: this.y + fy * eye.fwdM + ly * eye.latM,
      originHeightM: eye.heightM,
    };
  }

  private raycastDistance(): { distanceCm: number; hitHeightM: number } {
    const dx = Math.cos(this.headingRad);
    const dy = Math.sin(this.headingRad);
    const dz = -DISTANCE_RAY_SLOPE;
    const { ox, oy, originHeightM } = this.getDistanceRayOriginWorld();
    const oz = originHeightM;

    let minT = Infinity;

    const checkWall = (tWall: number) => {
      if (tWall < 0 || tWall >= minT) return;
      const z = oz + dz * tWall;
      if (z >= 0 && z <= 0.305) {
        minT = tWall;
      }
    };
    if (dx > 1e-9) checkWall((this.arena.widthM - ox) / dx);
    else if (dx < -1e-9) checkWall((0 - ox) / dx);
    if (dy > 1e-9) checkWall((this.arena.heightM - oy) / dy);
    else if (dy < -1e-9) checkWall((0 - oy) / dy);

    // Intersect floor plane y = 0 only if beam descends below ground before hitting anything
    if (dz < -1e-9) {
      const tFloor = (0.005 - oz) / dz;
      if (tFloor >= 0 && tFloor < minT) minT = tFloor;
    }

    for (const obs of this.arena.obstacles ?? []) {
      const obsMaxZ = obs.kind === 'low_barrier' ? 0.08 : 0.28;
      const t = ray3DOBB(ox, oy, oz, dx, dy, dz, obs, obs.rotationRad ?? 0, 0, obsMaxZ);
      if (t !== null && t < minT) minT = t;
    }

    for (const goal of this.arena.goalZones ?? []) {
      const baseZ = goal.baseY ?? 0;
      if (goal.kind === 'elevated_goal') {
        const h = goal.deckHeightM ?? (goal.levelRequired === 2 ? 0.34 : 0.18);
        const t = ray3DOBB(ox, oy, oz, dx, dy, dz, goal, 0, baseZ, baseZ + h);
        if (t !== null && t < minT) minT = t;
      } else if (goal.kind === 'catapult_basket') {
        const r = goal.radiusM ?? Math.min(goal.widthM, goal.heightM) / 2;
        const t = ray3DCylinder(
          ox,
          oy,
          oz,
          dx,
          dy,
          dz,
          goal.x,
          goal.y,
          r,
          baseZ,
          baseZ + CATAPULT_BASKET_HEIGHT_M
        );
        if (t !== null && t < minT) minT = t;
      }
    }

    for (const obj of this.objects) {
      if (obj.collected || obj.held || obj.inFlight || obj.containedBasketId) {
        continue;
      }
      const baseZ = obj.baseY ?? 0;
      const height = objectPhysicalHeight(obj.kind, obj.radiusM);
      let t: number | null;
      if (isBoxPiece(obj.kind)) {
        const s = obj.radiusM * 1.85;
        t = ray3DOBB(
          ox,
          oy,
          oz,
          dx,
          dy,
          dz,
          { x: obj.x, y: obj.y, widthM: s, heightM: s },
          0,
          baseZ,
          baseZ + height
        );
      } else {
        t = ray3DSphere(ox, oy, oz, dx, dy, dz, obj.x, obj.y, baseZ + obj.radiusM, obj.radiusM);
      }
      if (t !== null && t < minT) minT = t;
    }

    const hitDistM = Number.isFinite(minT)
      ? Math.min(MAX_ULTRASONIC_CM / 100, Math.max(0, minT))
      : MAX_ULTRASONIC_CM / 100;
    const hitHeightM = Math.max(0.005, originHeightM + dz * hitDistM);

    if (!Number.isFinite(minT)) {
      return { distanceCm: MAX_ULTRASONIC_CM, hitHeightM };
    }
    const cm = Math.min(MAX_ULTRASONIC_CM, Math.max(0, minT) * 100);
    return {
      distanceCm: Math.round(cm * 10) / 10,
      hitHeightM,
    };
  }

  private getColorSensorSampleWorld(): { sx: number; sy: number } {
    const origin = getColorSensorSampleLocalM(this.config);
    return {
      sx: this.x + Math.cos(this.headingRad) * origin.fwdM,
      sy: this.y + Math.sin(this.headingRad) * origin.fwdM,
    };
  }

  private findNearestColorObject(): ArenaObject | null {
    const { sx, sy } = this.getColorSensorSampleWorld();
    let best: ArenaObject | null = null;
    let bestDist = Infinity;

    for (const obj of this.objects) {
      if (obj.collected || obj.inFlight) continue;
      if (!obj.held && (obj.baseY ?? 0) > 0.14) continue;
      const dist = Math.hypot(obj.x - sx, obj.y - sy);
      if (dist <= obj.radiusM + 0.115 && dist < bestDist) {
        bestDist = dist;
        best = obj;
      }
    }

    return best;
  }

  private sampleColorSensor(): SensorColor {
    const hit = this.findNearestColorObject();
    if (hit) {
      return hit.color;
    }

    const { sx, sy } = this.getColorSensorSampleWorld();
    for (const zone of this.arena.colorZones ?? []) {
      if (pointInRect(sx, sy, zone) || pointInRect(this.x, this.y, zone)) {
        return zone.color;
      }
    }

    return 'none';
  }

  private hasNearbyColorObject(): boolean {
    return this.findNearestColorObject() !== null;
  }

  private isPointOnLine(px: number, py: number): boolean {
    for (const zone of this.arena.colorZones ?? []) {
      if (zone.color === 'black' && pointInRect(px, py, zone)) {
        return true;
      }
    }
    for (const path of this.arena.linePaths ?? []) {
      const nearest = nearestPointOnLinePath(px, py, path);
      if (nearest.dist <= path.widthM / 2 + 0.015) {
        return true;
      }
    }
    return false;
  }

  private isOnLegacyBlackZone(): boolean {
    const { fwdM } = getLineFollowerLocalM(this.config);
    const nx = this.x + Math.cos(this.headingRad) * fwdM;
    const ny = this.y + Math.sin(this.headingRad) * fwdM;
    return (this.arena.colorZones ?? []).some(
      (zone) => zone.color === 'black' && (pointInRect(nx, ny, zone) || pointInRect(this.x, this.y, zone))
    );
  }

  private sampleLineChannels(): { left: boolean; center: boolean; right: boolean } {
    const { fwdM, channelOffsetM } = getLineFollowerLocalM(this.config);
    const nx = this.x + Math.cos(this.headingRad) * fwdM;
    const ny = this.y + Math.sin(this.headingRad) * fwdM;
    const rx = Math.sin(this.headingRad);
    const ry = -Math.cos(this.headingRad);

    return {
      left: this.isPointOnLine(nx - rx * channelOffsetM, ny - ry * channelOffsetM),
      center: this.isPointOnLine(nx, ny),
      right: this.isPointOnLine(nx + rx * channelOffsetM, ny + ry * channelOffsetM),
    };
  }

  private isOnFloorLine(): boolean {
    const ch = this.sampleLineChannels();
    return ch.left || ch.center || ch.right || this.isOnLegacyBlackZone();
  }

  private sampleLineOffset(): number {
    const { fwdM } = getLineFollowerLocalM(this.config);
    const nx = this.x + Math.cos(this.headingRad) * fwdM;
    const ny = this.y + Math.sin(this.headingRad) * fwdM;
    const rx = Math.sin(this.headingRad);
    const ry = -Math.cos(this.headingRad);

    let bestDist = Infinity;
    let bestOffset = 0;

    for (const path of this.arena.linePaths ?? []) {
      const nearest = nearestPointOnLinePath(nx, ny, path);
      const maxRange = path.widthM / 2 + 0.09;
      if (nearest.dist <= maxRange && nearest.dist < bestDist) {
        bestDist = nearest.dist;
        const lateralErr = (nearest.cx - nx) * rx + (nearest.cy - ny) * ry;
        bestOffset = clamp(lateralErr / Math.max(0.05, path.widthM / 2), -1, 1);
      }
    }

    if (Number.isFinite(bestDist)) {
      return bestOffset;
    }

    for (const zone of this.arena.colorZones ?? []) {
      if (zone.color !== 'black') continue;
      if (pointInRect(nx, ny, zone) || pointInRect(this.x, this.y, zone)) {
        const lateralErr = (zone.x - nx) * rx + (zone.y - ny) * ry;
        return clamp(lateralErr / Math.max(0.05, zone.widthM / 2), -1, 1);
      }
    }
    return 0;
  }
}
