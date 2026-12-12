/**
 * Robot Catalog — the single source of truth for all 21 hardware parts,
 * the 27 hardware APIs those parts unlock, deterministic 2-slot manipulator
 * pairing rules, and derived physical stats consumed by the simulator,
 * pre-flight checker, and FTC Java transpiler.
 *
 * Pure TypeScript: no React, DOM or Three.js imports.
 */

export type PartSlot = 'chassis' | 'drivetrain' | 'manipulator' | 'sensor';
export const PART_SLOTS: readonly PartSlot[] = ['chassis', 'drivetrain', 'manipulator', 'sensor'];

export type ChassisId = 'scout' | 'uchannel' | 'cargo' | 'titan';
export type DrivetrainId = 'grip' | 'omni' | 'mecanum' | 'treads';
export type FrontToolId = 'roller_intake' | 'servo_claw' | 'magnetic_picker' | 'pusher_plow';
export type TopToolId = 'catapult_launcher' | 'linear_slide_lift';
export type ManipulatorId = FrontToolId | TopToolId;
export type SensorId = 'distance' | 'color' | 'lineFollower' | 'gps';
export type PartId = ChassisId | DrivetrainId | ManipulatorId | SensorId;

export interface SensorToggleMap {
  readonly distance: boolean;
  readonly color: boolean;
  readonly lineFollower: boolean;
  readonly gps: boolean;
}

export const CHASSIS_IDS: readonly ChassisId[] = ['scout', 'uchannel', 'cargo', 'titan'];
export const DRIVETRAIN_IDS: readonly DrivetrainId[] = ['grip', 'omni', 'mecanum', 'treads'];
export const FRONT_TOOL_IDS: readonly FrontToolId[] = [
  'roller_intake',
  'servo_claw',
  'magnetic_picker',
  'pusher_plow',
];
export const TOP_TOOL_IDS: readonly TopToolId[] = [
  'catapult_launcher',
  'linear_slide_lift',
];
export const SENSOR_IDS: readonly SensorId[] = ['distance', 'color', 'lineFollower', 'gps'];

export type HardwareApi =
  | 'wheels.drive'
  | 'wheels.turn'
  | 'wheels.strafe'
  | 'intake.on'
  | 'intake.off'
  | 'intake.reverse'
  | 'intake.count'
  | 'claw.grab'
  | 'claw.release'
  | 'claw.is_holding'
  | 'magnet.down'
  | 'magnet.up'
  | 'magnet.on'
  | 'magnet.off'
  | 'magnet.is_holding'
  | 'catapult.launch'
  | 'catapult.is_ready'
  | 'lift.set_level'
  | 'lift.height'
  | 'sensor.distance'
  | 'color.read'
  | 'color.has_object'
  | 'line.on_line'
  | 'line.offset'
  | 'gps.x'
  | 'gps.y'
  | 'gps.angle';

/** APIs provided by the arena/runtime itself, independent of installed hardware. */
export type SystemApi = 'mission.active' | 'key.pressed' | 'key.just_pressed';
export type RobotApi = HardwareApi | SystemApi;

export type SensorColor = 'red' | 'blue' | 'yellow' | 'black' | 'none';
export const SENSOR_COLORS: readonly SensorColor[] = ['red', 'blue', 'yellow', 'black', 'none'];

export type ValueTypeName = 'number' | 'string' | 'boolean' | 'none';

export interface ApiSpec {
  readonly minArgs?: number;
  readonly argTypes: readonly ('number' | 'string')[];
  readonly returns: ValueTypeName;
  /** Blocking calls suspend the program until the robot reports the action complete. */
  readonly blocking?: boolean;
}

export const API_SPECS: Readonly<Record<RobotApi, ApiSpec>> = {
  'wheels.drive': { argTypes: ['number'], returns: 'none' },
  'wheels.turn': { argTypes: ['number'], returns: 'none', blocking: true },
  'wheels.strafe': { argTypes: ['number'], returns: 'none' },
  'intake.on': { argTypes: [], returns: 'none' },
  'intake.off': { argTypes: [], returns: 'none' },
  'intake.reverse': { argTypes: [], returns: 'none' },
  'intake.count': { argTypes: [], returns: 'number' },
  'claw.grab': { argTypes: [], returns: 'boolean' },
  'claw.release': { argTypes: [], returns: 'none' },
  'claw.is_holding': { argTypes: [], returns: 'boolean' },
  'magnet.down': { argTypes: [], returns: 'none' },
  'magnet.up': { argTypes: [], returns: 'none' },
  'magnet.on': { argTypes: [], returns: 'boolean' },
  'magnet.off': { argTypes: [], returns: 'none' },
  'magnet.is_holding': { argTypes: [], returns: 'boolean' },
  'catapult.launch': { argTypes: [], returns: 'boolean' },
  'catapult.is_ready': { argTypes: [], returns: 'boolean' },
  'lift.set_level': { argTypes: ['number'], returns: 'none', blocking: true },
  'lift.height': { argTypes: [], returns: 'number' },
  'sensor.distance': { argTypes: [], returns: 'number' },
  'color.read': { argTypes: [], returns: 'string' },
  'color.has_object': { argTypes: [], returns: 'boolean' },
  'line.on_line': { argTypes: [], returns: 'boolean' },
  'line.offset': { argTypes: [], returns: 'number' },
  'gps.x': { argTypes: [], returns: 'number' },
  'gps.y': { argTypes: [], returns: 'number' },
  'gps.angle': { argTypes: [], returns: 'number' },
  'mission.active': { argTypes: [], returns: 'boolean' },
  'key.pressed': { argTypes: ['string'], returns: 'boolean' },
  'key.just_pressed': { argTypes: ['string'], returns: 'boolean' },
};

export function isRobotApi(name: string): name is RobotApi {
  return Object.prototype.hasOwnProperty.call(API_SPECS, name);
}

export function isHardwareApi(name: string): name is HardwareApi {
  return isRobotApi(name) && !name.startsWith('mission.') && !name.startsWith('key.');
}

interface BasePart<Id extends PartId, Slot extends PartSlot> {
  readonly id: Id;
  readonly slot: Slot;
  /** i18n key relative to `engine`, e.g. `parts.uchannel`. */
  readonly nameKey: string;
  readonly weightKg: number;
  readonly apis: readonly HardwareApi[];
  /** Multiplies the robot's total battery drain. 1 = neutral. */
  readonly batteryDrawMultiplier: number;
}

export interface ChassisPart extends BasePart<ChassisId, 'chassis'> {
  readonly batteryMax: number;
  readonly speedMultiplier: number;
  readonly turnMultiplier: number;
  readonly hitbox: { readonly widthM: number; readonly lengthM: number };
  readonly pushPower: number;
}

export interface DrivetrainPart extends BasePart<DrivetrainId, 'drivetrain'> {
  readonly speedMultiplier: number;
  readonly turnMultiplier: number;
  /** 0..1 — share of normal grip kept on ice/oil zones and lateral resistance. */
  readonly traction: number;
  readonly pushBonus: number;
  readonly holonomic: boolean;
}

export interface FrontManipulatorPart extends BasePart<FrontToolId, 'manipulator'> {
  readonly subSlot: 'front';
  readonly activeDrawPerSec: number;
  readonly pushBonus: number;
  readonly hitboxWidthBonusM: number;
}

export interface TopManipulatorPart extends BasePart<TopToolId, 'manipulator'> {
  readonly subSlot: 'top';
  readonly activeDrawPerSec: number;
  readonly pushBonus: number;
  readonly hitboxWidthBonusM: number;
}

export type ManipulatorPart = FrontManipulatorPart | TopManipulatorPart;

export type SensorPart = BasePart<SensorId, 'sensor'>;

export type PartDefinition = ChassisPart | DrivetrainPart | ManipulatorPart | SensorPart;

type Catalog = {
  readonly [K in ChassisId]: ChassisPart;
} & {
  readonly [K in DrivetrainId]: DrivetrainPart;
} & {
  readonly [K in FrontToolId]: FrontManipulatorPart;
} & {
  readonly [K in TopToolId]: TopManipulatorPart;
} & {
  readonly [K in SensorId]: SensorPart;
};

/** Push power needed to shove a heavy crate instead of bouncing off it. */
export const HEAVY_CRATE_PUSH_POWER = 3;

export const PART_CATALOG: Catalog = {
  // ── 1. CHASSIS (4) ───────────────────────────────────────────────────────
  scout: {
    id: 'scout',
    slot: 'chassis',
    nameKey: 'parts.scout',
    weightKg: 1.2,
    apis: [],
    batteryDrawMultiplier: 1,
    batteryMax: 100,
    speedMultiplier: 1.15,
    turnMultiplier: 1.2,
    hitbox: { widthM: 0.28, lengthM: 0.3 },
    pushPower: 1,
  },
  uchannel: {
    id: 'uchannel',
    slot: 'chassis',
    nameKey: 'parts.uchannel',
    weightKg: 2.0,
    apis: [],
    batteryDrawMultiplier: 1,
    batteryMax: 120,
    speedMultiplier: 1.0,
    turnMultiplier: 1.0,
    hitbox: { widthM: 0.34, lengthM: 0.36 },
    pushPower: 2,
  },
  cargo: {
    id: 'cargo',
    slot: 'chassis',
    nameKey: 'parts.cargo',
    weightKg: 2.4,
    apis: [],
    batteryDrawMultiplier: 1,
    batteryMax: 140,
    speedMultiplier: 0.92,
    turnMultiplier: 0.82,
    hitbox: { widthM: 0.36, lengthM: 0.46 },
    pushPower: 2,
  },
  titan: {
    id: 'titan',
    slot: 'chassis',
    nameKey: 'parts.titan',
    weightKg: 3.4,
    apis: [],
    batteryDrawMultiplier: 1,
    batteryMax: 160,
    speedMultiplier: 0.78,
    turnMultiplier: 0.85,
    hitbox: { widthM: 0.44, lengthM: 0.42 },
    pushPower: 4,
  },

  // ── 2. DRIVETRAIN (4) ────────────────────────────────────────────────────
  grip: {
    id: 'grip',
    slot: 'drivetrain',
    nameKey: 'parts.grip',
    weightKg: 0.6,
    apis: ['wheels.drive', 'wheels.turn'],
    batteryDrawMultiplier: 1,
    speedMultiplier: 1.0,
    turnMultiplier: 0.9,
    traction: 0.85,
    pushBonus: 1,
    holonomic: false,
  },
  omni: {
    id: 'omni',
    slot: 'drivetrain',
    nameKey: 'parts.omni',
    weightKg: 0.55,
    apis: ['wheels.drive', 'wheels.turn'],
    batteryDrawMultiplier: 1,
    speedMultiplier: 1.02,
    turnMultiplier: 1.35,
    traction: 0.45,
    pushBonus: 0,
    holonomic: false,
  },
  mecanum: {
    id: 'mecanum',
    slot: 'drivetrain',
    nameKey: 'parts.mecanum',
    weightKg: 0.8,
    apis: ['wheels.drive', 'wheels.turn', 'wheels.strafe'],
    batteryDrawMultiplier: 1.2,
    speedMultiplier: 0.88,
    turnMultiplier: 1.0,
    traction: 0.5,
    pushBonus: 0,
    holonomic: true,
  },
  treads: {
    id: 'treads',
    slot: 'drivetrain',
    nameKey: 'parts.treads',
    weightKg: 1.2,
    apis: ['wheels.drive', 'wheels.turn'],
    batteryDrawMultiplier: 1.1,
    speedMultiplier: 0.72,
    turnMultiplier: 0.75,
    traction: 1.0,
    pushBonus: 2,
    holonomic: false,
  },

  // ── 3. MANIPULATOR — SLOT 1 FRONT TOOLS (4) ──────────────────────────────
  roller_intake: {
    id: 'roller_intake',
    slot: 'manipulator',
    subSlot: 'front',
    nameKey: 'parts.roller_intake',
    weightKg: 0.55,
    apis: ['intake.on', 'intake.off', 'intake.reverse', 'intake.count'],
    batteryDrawMultiplier: 1,
    activeDrawPerSec: 0.4,
    pushBonus: 0,
    hitboxWidthBonusM: 0,
  },
  servo_claw: {
    id: 'servo_claw',
    slot: 'manipulator',
    subSlot: 'front',
    nameKey: 'parts.servo_claw',
    weightKg: 0.45,
    apis: ['claw.grab', 'claw.release', 'claw.is_holding'],
    batteryDrawMultiplier: 1,
    activeDrawPerSec: 0.1,
    pushBonus: 0,
    hitboxWidthBonusM: 0,
  },
  magnetic_picker: {
    id: 'magnetic_picker',
    slot: 'manipulator',
    subSlot: 'front',
    nameKey: 'parts.magnetic_picker',
    weightKg: 0.5,
    apis: ['magnet.down', 'magnet.up', 'magnet.on', 'magnet.off', 'magnet.is_holding'],
    batteryDrawMultiplier: 1.05,
    activeDrawPerSec: 0.25,
    pushBonus: 0,
    hitboxWidthBonusM: 0,
  },
  pusher_plow: {
    id: 'pusher_plow',
    slot: 'manipulator',
    subSlot: 'front',
    nameKey: 'parts.pusher_plow',
    weightKg: 0.75,
    apis: [],
    batteryDrawMultiplier: 1,
    activeDrawPerSec: 0,
    pushBonus: 2,
    hitboxWidthBonusM: 0.14,
  },

  // ── 3. MANIPULATOR — SLOT 2 TOP / OUTTAKE TOOLS (2) ──────────────────────
  catapult_launcher: {
    id: 'catapult_launcher',
    slot: 'manipulator',
    subSlot: 'top',
    nameKey: 'parts.catapult_launcher',
    weightKg: 0.6,
    apis: ['catapult.launch', 'catapult.is_ready'],
    batteryDrawMultiplier: 1.05,
    activeDrawPerSec: 0.2,
    pushBonus: 0,
    hitboxWidthBonusM: 0,
  },
  linear_slide_lift: {
    id: 'linear_slide_lift',
    slot: 'manipulator',
    subSlot: 'top',
    nameKey: 'parts.linear_slide_lift',
    weightKg: 0.7,
    apis: ['lift.set_level', 'lift.height'],
    batteryDrawMultiplier: 1.08,
    activeDrawPerSec: 0.18,
    pushBonus: 0,
    hitboxWidthBonusM: 0,
  },

  // ── 4. SENSORS (4) ───────────────────────────────────────────────────────
  distance: {
    id: 'distance',
    slot: 'sensor',
    nameKey: 'parts.distance',
    weightKg: 0.1,
    apis: ['sensor.distance'],
    batteryDrawMultiplier: 1,
  },
  color: {
    id: 'color',
    slot: 'sensor',
    nameKey: 'parts.color',
    weightKg: 0.1,
    apis: ['color.read', 'color.has_object'],
    batteryDrawMultiplier: 1,
  },
  lineFollower: {
    id: 'lineFollower',
    slot: 'sensor',
    nameKey: 'parts.lineFollower',
    weightKg: 0.12,
    apis: ['line.on_line', 'line.offset'],
    batteryDrawMultiplier: 1.02,
  },
  gps: {
    id: 'gps',
    slot: 'sensor',
    nameKey: 'parts.gps',
    weightKg: 0.15,
    apis: ['gps.x', 'gps.y', 'gps.angle'],
    batteryDrawMultiplier: 1.05,
  },
};

export interface RobotConfig {
  readonly chassis: ChassisId;
  readonly drivetrain: DrivetrainId;
  readonly frontTool: FrontToolId | 'none';
  readonly topTool: TopToolId | 'none';
  readonly sensors: SensorToggleMap;
}

export const DEFAULT_ROBOT_CONFIG: RobotConfig = {
  chassis: 'scout',
  drivetrain: 'grip',
  frontTool: 'none',
  topTool: 'none',
  sensors: {
    distance: false,
    color: false,
    lineFollower: false,
    gps: false,
  },
};

// ── Deterministic 2-Slot Manipulator Pairing Resolver ──────────────────────

export const ALLOWED_TOP_TOOLS_BY_FRONT: Readonly<
  Record<FrontToolId | 'none', readonly TopToolId[]>
> = {
  none: [],
  roller_intake: ['catapult_launcher'],
  servo_claw: ['linear_slide_lift'],
  magnetic_picker: ['linear_slide_lift'],
  pusher_plow: [],
};

export function isTopSlotLocked(frontTool: FrontToolId | 'none'): boolean {
  return frontTool === 'pusher_plow';
}

export function isTopToolCompatible(
  frontTool: FrontToolId | 'none',
  topTool: TopToolId | 'none'
): boolean {
  if (topTool === 'none') return true;
  return ALLOWED_TOP_TOOLS_BY_FRONT[frontTool].includes(topTool);
}

export function requiredFrontForTopTool(topTool: TopToolId): FrontToolId {
  return topTool === 'linear_slide_lift' ? 'servo_claw' : 'roller_intake';
}

export interface PairingValidationResult {
  readonly valid: boolean;
  readonly reason?: 'plow_blocks_top' | 'requires_roller_intake' | 'requires_claw_or_magnet';
}

export function validateManipulatorPairing(config: RobotConfig): PairingValidationResult {
  if (config.topTool === 'none') return { valid: true };
  if (config.frontTool === 'pusher_plow') {
    return { valid: false, reason: 'plow_blocks_top' };
  }
  if (config.topTool === 'linear_slide_lift') {
    if (config.frontTool === 'servo_claw' || config.frontTool === 'magnetic_picker') {
      return { valid: true };
    }
    return { valid: false, reason: 'requires_claw_or_magnet' };
  }
  if (config.frontTool === 'roller_intake') {
    return { valid: true };
  }
  return { valid: false, reason: 'requires_roller_intake' };
}

export function resolveFrontToolSelection(
  config: RobotConfig,
  nextFront: FrontToolId | 'none'
): { readonly config: RobotConfig; readonly clearedTop: TopToolId | null } {
  const compatible = isTopToolCompatible(nextFront, config.topTool);
  const clearedTop = compatible || config.topTool === 'none' ? null : config.topTool;
  return {
    config: {
      ...config,
      frontTool: nextFront,
      topTool: compatible ? config.topTool : 'none',
    },
    clearedTop,
  };
}

export function resolveTopToolSelection(
  config: RobotConfig,
  nextTop: TopToolId | 'none'
): { readonly config: RobotConfig; readonly autoPairedFront: FrontToolId | null } {
  if (nextTop === 'none') {
    return {
      config: { ...config, topTool: 'none' },
      autoPairedFront: null,
    };
  }
  if (isTopToolCompatible(config.frontTool, nextTop)) {
    return {
      config: { ...config, topTool: nextTop },
      autoPairedFront: null,
    };
  }
  const autoFront = requiredFrontForTopTool(nextTop);
  return {
    config: {
      ...config,
      frontTool: autoFront,
      topTool: nextTop,
    },
    autoPairedFront: autoFront,
  };
}

/** Top speed (m/s) of the reference drivetrain before part multipliers. */
export const BASE_MAX_SPEED_MPS = 1;
/** In-place turn rate (deg/s) of the reference drivetrain. */
export const BASE_TURN_RATE_DPS = 180;
/** Motor force (N) shared across drivetrains — lighter robots accelerate faster. */
export const DRIVE_FORCE_N = 10;

export interface RobotStats {
  readonly weightKg: number;
  readonly maxSpeed: number;
  readonly acceleration: number;
  readonly turnRateDps: number;
  readonly batteryMax: number;
  readonly batteryDrawMultiplier: number;
  readonly traction: number;
  readonly holonomic: boolean;
  readonly pushPower: number;
  readonly cargoCapacity: number;
  readonly toolActiveDrawPerSec: number;
  readonly hitbox: { readonly widthM: number; readonly lengthM: number };
  readonly unlockedAPIs: readonly HardwareApi[];
}

const ALL_PARTS: readonly PartDefinition[] = Object.values(PART_CATALOG);

export function partsInSlot(slot: PartSlot): PartDefinition[] {
  return ALL_PARTS.filter((part) => part.slot === slot);
}

export function enabledSensorIds(sensors: SensorToggleMap): SensorId[] {
  return SENSOR_IDS.filter((id) => sensors[id]);
}

export function installedParts(config: RobotConfig): PartDefinition[] {
  const parts: PartDefinition[] = [
    PART_CATALOG[config.chassis],
    PART_CATALOG[config.drivetrain],
  ];
  if (config.frontTool !== 'none') {
    parts.push(PART_CATALOG[config.frontTool]);
  }
  if (config.topTool !== 'none') {
    parts.push(PART_CATALOG[config.topTool]);
  }
  for (const sensorId of SENSOR_IDS) {
    if (config.sensors[sensorId]) {
      parts.push(PART_CATALOG[sensorId]);
    }
  }
  return parts;
}

export function providersOf(api: HardwareApi): PartId[] {
  return ALL_PARTS.filter((part) => part.apis.includes(api)).map((part) => part.id);
}

export function computeRobotStats(config: RobotConfig): RobotStats {
  const chassis = PART_CATALOG[config.chassis];
  const drivetrain = PART_CATALOG[config.drivetrain];
  const frontTool = config.frontTool !== 'none' ? PART_CATALOG[config.frontTool] : null;
  const topTool = config.topTool !== 'none' ? PART_CATALOG[config.topTool] : null;
  const parts = installedParts(config);

  const weightKg = parts.reduce((sum, part) => sum + part.weightKg, 0);
  const batteryDrawMultiplier = parts.reduce((product, part) => product * part.batteryDrawMultiplier, 1);
  const unlocked = new Set<HardwareApi>(parts.flatMap((part) => part.apis));
  // Catapult feeds balls one-way up the ramp into the rear cradle; reverse eject is disabled
  if (config.topTool === 'catapult_launcher') {
    unlocked.delete('intake.reverse');
  }

  const cargoCapacity =
    config.frontTool === 'roller_intake'
      ? 2
      : config.frontTool === 'servo_claw' || config.frontTool === 'magnetic_picker'
        ? 1
        : 0;

  return {
    weightKg,
    maxSpeed: BASE_MAX_SPEED_MPS * chassis.speedMultiplier * drivetrain.speedMultiplier,
    acceleration: DRIVE_FORCE_N / weightKg,
    turnRateDps: BASE_TURN_RATE_DPS * chassis.turnMultiplier * drivetrain.turnMultiplier,
    batteryMax: chassis.batteryMax,
    batteryDrawMultiplier,
    traction: drivetrain.traction,
    holonomic: drivetrain.holonomic,
    pushPower:
      chassis.pushPower +
      drivetrain.pushBonus +
      (frontTool?.pushBonus ?? 0) +
      (topTool?.pushBonus ?? 0),
    cargoCapacity,
    toolActiveDrawPerSec: (frontTool?.activeDrawPerSec ?? 0) + (topTool?.activeDrawPerSec ?? 0),
    hitbox: {
      widthM:
        chassis.hitbox.widthM +
        (frontTool?.hitboxWidthBonusM ?? 0) +
        (topTool?.hitboxWidthBonusM ?? 0),
      lengthM: chassis.hitbox.lengthM,
    },
    unlockedAPIs: [...unlocked],
  };
}
