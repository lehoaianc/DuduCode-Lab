import { describe, expect, it } from 'vitest';
import {
  API_SPECS,
  CHASSIS_IDS,
  DEFAULT_ROBOT_CONFIG,
  DRIVETRAIN_IDS,
  FRONT_TOOL_IDS,
  HEAVY_CRATE_PUSH_POWER,
  PART_CATALOG,
  PART_SLOTS,
  SENSOR_IDS,
  TOP_TOOL_IDS,
  computeRobotStats,
  isTopSlotLocked,
  isTopToolCompatible,
  partsInSlot,
  providersOf,
  resolveFrontToolSelection,
  resolveTopToolSelection,
  validateManipulatorPairing,
  type RobotConfig,
} from '../../src/engine/robotCatalog';

const base: RobotConfig = {
  chassis: 'scout',
  drivetrain: 'grip',
  frontTool: 'servo_claw',
  topTool: 'none',
  sensors: {
    distance: true,
    color: false,
    lineFollower: false,
    gps: false,
  },
};

describe('robotCatalog — 18-part inventory', () => {
  it('defines exactly 18 parts split 4/4/6/4 across the 4 slots', () => {
    expect(Object.keys(PART_CATALOG)).toHaveLength(18);
    expect(PART_SLOTS).toEqual(['chassis', 'drivetrain', 'manipulator', 'sensor']);
    expect(partsInSlot('chassis').map((p) => p.id)).toEqual(CHASSIS_IDS);
    expect(partsInSlot('drivetrain').map((p) => p.id)).toEqual(DRIVETRAIN_IDS);
    expect(partsInSlot('manipulator').map((p) => p.id)).toEqual([
      ...FRONT_TOOL_IDS,
      ...TOP_TOOL_IDS,
    ]);
    expect(partsInSlot('sensor').map((p) => p.id)).toEqual(SENSOR_IDS);
  });

  it('keys every catalog entry by its own id with a positive weight', () => {
    for (const [key, part] of Object.entries(PART_CATALOG)) {
      expect(part.id).toBe(key);
      expect(part.weightKg).toBeGreaterThan(0);
    }
  });
});

describe('robotCatalog — derived stats & physical trade-offs', () => {
  it('derives cargoCapacity from mounted tools (not chassis) and preserves frame trade-offs', () => {
    const scout = computeRobotStats(base);
    const uchannel = computeRobotStats({ ...base, chassis: 'uchannel' });
    const cargo = computeRobotStats({ ...base, chassis: 'cargo' });
    const titan = computeRobotStats({ ...base, chassis: 'titan' });

    // Servo claw holds 1 regardless of chassis
    expect(scout.cargoCapacity).toBe(1);
    expect(uchannel.cargoCapacity).toBe(1);
    expect(cargo.cargoCapacity).toBe(1);
    expect(titan.cargoCapacity).toBe(1);

    // Roller intake & catapult launcher cap at 2 on ALL chassis, and catapult locks intake.reverse
    for (const chassis of CHASSIS_IDS) {
      const intakeOnly = computeRobotStats({
        ...base,
        chassis,
        frontTool: 'roller_intake',
        topTool: 'none',
      });
      expect(intakeOnly.cargoCapacity).toBe(2);
      expect(intakeOnly.unlockedAPIs).toContain('intake.reverse');

      const catapult = computeRobotStats({
        ...base,
        chassis,
        frontTool: 'roller_intake',
        topTool: 'catapult_launcher',
      });
      expect(catapult.cargoCapacity).toBe(2);
      expect(catapult.unlockedAPIs).not.toContain('intake.reverse');
    }

    expect(computeRobotStats({ ...base, frontTool: 'none' }).cargoCapacity).toBe(0);
    expect(computeRobotStats({ ...base, frontTool: 'pusher_plow' }).cargoCapacity).toBe(0);

    expect(scout.maxSpeed).toBeGreaterThan(uchannel.maxSpeed);
    expect(uchannel.maxSpeed).toBeGreaterThan(titan.maxSpeed);
    expect(scout.turnRateDps).toBeGreaterThan(cargo.turnRateDps);
    expect(titan.pushPower).toBeGreaterThan(uchannel.pushPower);
    expect(titan.hitbox.widthM).toBeGreaterThan(scout.hitbox.widthM);
    expect(cargo.hitbox.lengthM).toBeGreaterThan(scout.hitbox.lengthM);
  });

  it('models drivetrain speed, turn rate, traction, and strafe across 4 drivetrains', () => {
    const grip = computeRobotStats(base);
    const omni = computeRobotStats({ ...base, drivetrain: 'omni' });
    const mecanum = computeRobotStats({ ...base, drivetrain: 'mecanum' });
    const treads = computeRobotStats({ ...base, drivetrain: 'treads' });

    expect(omni.turnRateDps).toBeGreaterThan(grip.turnRateDps);
    expect(treads.traction).toBe(1);
    expect(treads.maxSpeed).toBeLessThan(grip.maxSpeed);
    expect(mecanum.holonomic).toBe(true);
    expect(grip.holonomic).toBe(false);
  });

  it('lets heavy chassis, treads, or pusher_plow reach heavy-crate push power', () => {
    expect(computeRobotStats(base).pushPower).toBeLessThan(HEAVY_CRATE_PUSH_POWER);
    expect(computeRobotStats({ ...base, chassis: 'titan' }).pushPower).toBeGreaterThanOrEqual(
      HEAVY_CRATE_PUSH_POWER
    );
    expect(computeRobotStats({ ...base, drivetrain: 'treads' }).pushPower).toBeGreaterThanOrEqual(
      HEAVY_CRATE_PUSH_POWER
    );
    expect(
      computeRobotStats({ ...base, frontTool: 'pusher_plow' }).pushPower
    ).toBeGreaterThanOrEqual(HEAVY_CRATE_PUSH_POWER);
  });

  it('gives pusher_plow zero active draw and a wider hitbox', () => {
    expect(PART_CATALOG.pusher_plow.activeDrawPerSec).toBe(0);
    const plain = computeRobotStats({ ...base, frontTool: 'none' });
    const plow = computeRobotStats({ ...base, frontTool: 'pusher_plow' });
    expect(plow.hitbox.widthM).toBeGreaterThan(plain.hitbox.widthM);
  });
});

describe('robotCatalog — deterministic 2-slot manipulator pairing', () => {
  it('enforces valid pairings and detects conflicts cleanly', () => {
    expect(isTopToolCompatible('roller_intake', 'catapult_launcher')).toBe(true);
    expect(isTopToolCompatible('roller_intake', 'linear_slide_lift')).toBe(false);

    expect(isTopToolCompatible('servo_claw', 'linear_slide_lift')).toBe(true);
    expect(isTopToolCompatible('magnetic_picker', 'linear_slide_lift')).toBe(true);
    expect(isTopToolCompatible('servo_claw', 'catapult_launcher')).toBe(false);

    expect(isTopSlotLocked('pusher_plow')).toBe(true);
    expect(isTopSlotLocked('roller_intake')).toBe(false);

    expect(
      validateManipulatorPairing({ ...base, frontTool: 'pusher_plow', topTool: 'catapult_launcher' })
    ).toEqual({ valid: false, reason: 'plow_blocks_top' });
    expect(
      validateManipulatorPairing({ ...base, frontTool: 'servo_claw', topTool: 'catapult_launcher' })
    ).toEqual({ valid: false, reason: 'requires_roller_intake' });
    expect(
      validateManipulatorPairing({
        ...base,
        frontTool: 'roller_intake',
        topTool: 'linear_slide_lift',
      })
    ).toEqual({ valid: false, reason: 'requires_claw_or_magnet' });
  });

  it('auto-pairs Slot 1 when selecting an incompatible Top tool and clears incompatible Top when switching Front', () => {
    const catapultRes = resolveTopToolSelection(
      { ...base, frontTool: 'servo_claw', topTool: 'none' },
      'catapult_launcher'
    );
    expect(catapultRes.autoPairedFront).toBe('roller_intake');
    expect(catapultRes.config.frontTool).toBe('roller_intake');
    expect(catapultRes.config.topTool).toBe('catapult_launcher');

    const liftRes = resolveTopToolSelection(
      { ...base, frontTool: 'roller_intake', topTool: 'catapult_launcher' },
      'linear_slide_lift'
    );
    expect(liftRes.autoPairedFront).toBe('servo_claw');
    expect(liftRes.config.frontTool).toBe('servo_claw');
    expect(liftRes.config.topTool).toBe('linear_slide_lift');

    // Switching frontTool to pusher_plow clears topTool
    const plowRes = resolveFrontToolSelection(liftRes.config, 'pusher_plow');
    expect(plowRes.clearedTop).toBe('linear_slide_lift');
    expect(plowRes.config.frontTool).toBe('pusher_plow');
    expect(plowRes.config.topTool).toBe('none');
  });
});

describe('robotCatalog — unlocked APIs', () => {
  it('unlocks all drivetrain, manipulator, and multi-sensor APIs accurately', () => {
    const mecApis = computeRobotStats({ ...base, drivetrain: 'mecanum' }).unlockedAPIs;
    expect(mecApis).toEqual(
      expect.arrayContaining(['wheels.drive', 'wheels.turn', 'wheels.strafe'])
    );

    const allSensors = computeRobotStats({
      ...base,
      sensors: { distance: true, color: true, lineFollower: true, gps: true },
    }).unlockedAPIs;
    expect(allSensors).toEqual(
      expect.arrayContaining([
        'sensor.distance',
        'color.read',
        'color.has_object',
        'line.on_line',
        'line.offset',
        'gps.x',
        'gps.y',
        'gps.angle',
      ])
    );

    expect(providersOf('wheels.strafe')).toEqual(['mecanum']);
    expect(providersOf('intake.on')).toEqual(['roller_intake']);
    expect(providersOf('magnet.down')).toEqual(['magnetic_picker']);
    expect(providersOf('magnet.up')).toEqual(['magnetic_picker']);
    expect(providersOf('catapult.launch')).toEqual(['catapult_launcher']);
    expect(providersOf('gps.x')).toEqual(['gps']);
  });

  it('declares argument types and bare DEFAULT_ROBOT_CONFIG starter APIs', () => {
    expect(API_SPECS['wheels.strafe'].argTypes).toEqual(['number']);
    expect(API_SPECS['catapult.launch'].returns).toBe('boolean');
    expect(API_SPECS['lift.set_level'].blocking).toBe(true);
    expect(API_SPECS['color.read'].returns).toBe('string');
    expect(computeRobotStats(DEFAULT_ROBOT_CONFIG).unlockedAPIs).toEqual([
      'wheels.drive',
      'wheels.turn',
    ]);
  });
});
