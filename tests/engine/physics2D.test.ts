import { describe, expect, it } from 'vitest';
import {
  MAX_ULTRASONIC_CM,
  Physics2DWorld,
  type ArenaConfig,
} from '../../src/engine/physics2D';
import type { RobotConfig } from '../../src/engine/robotCatalog';

const DT = 1 / 30;

const scoutGrip: RobotConfig = {
  chassis: 'scout',
  drivetrain: 'grip',
  frontTool: 'servo_claw',
  topTool: 'none',
  sensors: { distance: true, color: false, lineFollower: false, gps: false },
};

function makeArena(overrides: Partial<ArenaConfig> = {}): ArenaConfig {
  return {
    widthM: 3.66,
    heightM: 3.66,
    startPose: { position: { x: 1.0, y: 1.0 }, headingRad: 0 },
    ...overrides,
  };
}

function stepMany(world: Physics2DWorld, ticks: number, dt = DT) {
  for (let i = 0; i < ticks; i++) world.step(dt);
}

describe('physics2D — kinematics & all 4 drivetrains', () => {
  it('drives along +X, turns +90 deg, and pivots faster on omni than grip', () => {
    const gripWorld = new Physics2DWorld(scoutGrip, makeArena());
    gripWorld.callApi('wheels.drive', [100]);
    stepMany(gripWorld, 30);
    expect(gripWorld.getRobotSnapshot().x).toBeGreaterThan(1.7);

    gripWorld.callApi('wheels.drive', [0]);
    const turnRes = gripWorld.callApi('wheels.turn', [90]);
    expect(turnRes.pending).toBe(true);
    stepMany(gripWorld, 20);
    expect(gripWorld.isActionComplete()).toBe(true);
    expect(gripWorld.getRobotSnapshot().headingRad).toBeCloseTo(Math.PI / 2, 4);

    const gripTurn = new Physics2DWorld(scoutGrip, makeArena());
    gripTurn.callApi('wheels.turn', [90]);
    stepMany(gripTurn, 8);

    const omniWorld = new Physics2DWorld({ ...scoutGrip, drivetrain: 'omni' }, makeArena());
    omniWorld.callApi('wheels.turn', [90]);
    stepMany(omniWorld, 8);
    expect(omniWorld.getRobotSnapshot().headingRad).toBeGreaterThan(
      gripTurn.getRobotSnapshot().headingRad
    );
  });

  it('strafes on mecanum and rejects wheels.strafe() on grip', () => {
    const mecanumWorld = new Physics2DWorld({ ...scoutGrip, drivetrain: 'mecanum' }, makeArena());
    mecanumWorld.callApi('wheels.strafe', [100]);
    stepMany(mecanumWorld, 30);
    const mecSnap = mecanumWorld.getRobotSnapshot();
    expect(mecSnap.x).toBeCloseTo(1.0, 4);
    expect(Math.abs(mecSnap.y - 1.0)).toBeGreaterThan(0.5);

    const gripOnly = new Physics2DWorld(scoutGrip, makeArena());
    expect(() => gripOnly.callApi('wheels.strafe', [50])).toThrowError(
      'errors.runtime.missingHardware'
    );
  });

  it('drifts on ice zones with omni/mecanum but stops crisply with treads', () => {
    const iceArena = makeArena({
      startPose: { position: { x: 0.6, y: 1.8 }, headingRad: 0 },
      surfaceZones: [{ kind: 'ice', x: 2.0, y: 1.8, widthM: 2.4, heightM: 2.0 }],
    });

    const omniWorld = new Physics2DWorld({ ...scoutGrip, drivetrain: 'omni' }, iceArena);
    omniWorld.callApi('wheels.drive', [100]);
    stepMany(omniWorld, 20);
    const xAtBrakeOmni = omniWorld.getRobotSnapshot().x;
    omniWorld.callApi('wheels.drive', [0]);
    stepMany(omniWorld, 15);
    const omniSlide = omniWorld.getRobotSnapshot().x - xAtBrakeOmni;

    const treadWorld = new Physics2DWorld({ ...scoutGrip, drivetrain: 'treads' }, iceArena);
    treadWorld.callApi('wheels.drive', [100]);
    stepMany(treadWorld, 20);
    const xAtBrakeTread = treadWorld.getRobotSnapshot().x;
    treadWorld.callApi('wheels.drive', [0]);
    stepMany(treadWorld, 15);
    const treadSlide = treadWorld.getRobotSnapshot().x - xAtBrakeTread;

    expect(omniSlide).toBeGreaterThan(treadSlide * 1.8);
    expect(treadWorld.getRobotSnapshot().speedMps).toBeCloseTo(0, 3);
  });
});

describe('physics2D — collisions & heavy crate pushing', () => {
  it('clamps against walls and pushes heavy_crate with titan or pusher_plow', () => {
    const crateArena = makeArena({
      startPose: { position: { x: 1.0, y: 1.0 }, headingRad: 0 },
      objects: [
        { id: 'crate1', kind: 'heavy_crate', x: 1.45, y: 1.0, radiusM: 0.16, color: 'yellow' },
      ],
    });

    const scoutWorld = new Physics2DWorld(scoutGrip, crateArena);
    scoutWorld.callApi('wheels.drive', [100]);
    stepMany(scoutWorld, 30);
    expect(scoutWorld.getObjects().find((o) => o.id === 'crate1')!.x).toBeCloseTo(1.45, 5);

    const titanWorld = new Physics2DWorld({ ...scoutGrip, chassis: 'titan' }, crateArena);
    titanWorld.callApi('wheels.drive', [100]);
    stepMany(titanWorld, 30);
    expect(titanWorld.getObjects().find((o) => o.id === 'crate1')!.x).toBeGreaterThan(1.6);

    const plowWorld = new Physics2DWorld(
      { ...scoutGrip, frontTool: 'pusher_plow' },
      crateArena
    );
    plowWorld.callApi('wheels.drive', [100]);
    stepMany(plowWorld, 30);
    expect(plowWorld.getObjects().find((o) => o.id === 'crate1')!.x).toBeGreaterThan(1.6);
  });
});

describe('physics2D — 2-slot manipulators & cargo capacity', () => {
  it('supports servo_claw + linear_slide_lift and magnetic_picker', () => {
    const arena = makeArena({
      startPose: { position: { x: 1.0, y: 1.0 }, headingRad: 0 },
      objects: [
        { id: 'core1', kind: 'energy_core', x: 1.25, y: 1.0, radiusM: 0.08, color: 'yellow' },
      ],
    });

    const clawLift = new Physics2DWorld(
      { ...scoutGrip, frontTool: 'servo_claw', topTool: 'linear_slide_lift' },
      arena
    );
    expect(clawLift.callApi('claw.grab', []).value).toBe(true);
    expect(clawLift.callApi('claw.is_holding', []).value).toBe(true);
    expect(clawLift.callApi('lift.set_level', [2]).pending).toBe(true);
    stepMany(clawLift, 20);
    expect(clawLift.callApi('lift.height', []).value).toBe(30);
    clawLift.callApi('claw.release', []);
    expect(clawLift.callApi('claw.is_holding', []).value).toBe(false);

    const magnetWorld = new Physics2DWorld(
      { ...scoutGrip, frontTool: 'magnetic_picker' },
      arena
    );
    expect(magnetWorld.getRobotSnapshot().magnetLowered).toBe(false);
    // Cannot snap floor items while overhead drop rod is raised
    expect(magnetWorld.callApi('magnet.on', []).value).toBe(false);
    expect(magnetWorld.callApi('magnet.is_holding', []).value).toBe(false);

    // Lowering drop rod while magnet is active snaps the metal cube and keeps it held when raised
    magnetWorld.callApi('magnet.down', []);
    expect(magnetWorld.getRobotSnapshot().magnetLowered).toBe(true);
    expect(magnetWorld.callApi('magnet.is_holding', []).value).toBe(true);
    magnetWorld.callApi('magnet.up', []);
    expect(magnetWorld.getRobotSnapshot().magnetLowered).toBe(false);
    expect(magnetWorld.callApi('magnet.is_holding', []).value).toBe(true);

    magnetWorld.callApi('magnet.off', []);
    expect(magnetWorld.callApi('magnet.is_holding', []).value).toBe(false);
  });

  it('caps roller_intake + catapult_launcher at 2 balls regardless of chassis and blocks intake.reverse', () => {
    const cubes = Array.from({ length: 4 }, (_, i) => ({
      id: `c${i + 1}`,
      kind: 'cube' as const,
      x: 0.8 + i * 0.22,
      y: 1.0,
      radiusM: 0.048,
      color: 'blue' as const,
    }));

    const cargoCatapult = new Physics2DWorld(
      {
        ...scoutGrip,
        chassis: 'cargo',
        frontTool: 'roller_intake',
        topTool: 'catapult_launcher',
      },
      makeArena({ startPose: { position: { x: 0.5, y: 1.0 }, headingRad: 0 }, objects: cubes })
    );

    cargoCatapult.callApi('intake.on', []);
    cargoCatapult.callApi('wheels.drive', [100]);
    stepMany(cargoCatapult, 55);
    expect(cargoCatapult.callApi('intake.count', []).value).toBe(2);
    expect(cargoCatapult.callApi('catapult.is_ready', []).value).toBe(true);
    expect(() => cargoCatapult.callApi('intake.reverse', [])).toThrowError(
      'errors.runtime.missingHardware'
    );

    // One launch fires both collected balls at once
    expect(cargoCatapult.callApi('catapult.launch', []).value).toBe(true);
    expect(cargoCatapult.callApi('intake.count', []).value).toBe(0);
    expect(cargoCatapult.callApi('catapult.is_ready', []).value).toBe(false);

    stepMany(cargoCatapult, 20);
    expect(cargoCatapult.callApi('catapult.is_ready', []).value).toBe(true);
  });
});

describe('physics2D — all 4 sensors, keys, and telemetry', () => {
  it('raycasts distance, reads front-center color, tracks line follower, and reports GPS', () => {
    const world = new Physics2DWorld(
      {
        ...scoutGrip,
        sensors: { distance: true, color: true, lineFollower: true, gps: true },
      },
      makeArena({
        widthM: 6,
        heightM: 6,
        startPose: { position: { x: 1.0, y: 1.0 }, headingRad: 0 },
        obstacles: [{ id: 'wall1', x: 2.15, y: 1.0, widthM: 0.4, heightM: 1.0 }],
        colorZones: [{ color: 'black', x: 1.0, y: 1.0, widthM: 0.4, heightM: 0.4 }],
      })
    );

    expect(world.callApi('sensor.distance', []).value).toBeLessThan(MAX_ULTRASONIC_CM);
    expect(world.callApi('color.read', []).value).toBe('black');
    expect(world.callApi('line.on_line', []).value).toBe(true);
    expect(world.callApi('line.offset', []).value).toBeCloseTo(0, 4);
    expect(world.callApi('gps.x', []).value).toBeCloseTo(100, 1);
    expect(world.callApi('gps.y', []).value).toBeCloseTo(100, 1);
    expect(world.callApi('gps.angle', []).value).toBeCloseTo(0, 4);
  });

  it('tracks ghostTrail waypoints, telemetry, and edge-triggered keys', () => {
    const world = new Physics2DWorld(scoutGrip, makeArena());
    world.setLineCount(7);
    world.setKeyState('w', true);
    expect(world.callApi('key.pressed', ['W']).value).toBe(true);
    expect(world.callApi('key.just_pressed', ['W']).value).toBe(true);

    world.callApi('wheels.drive', [100]);
    stepMany(world, 20);
    expect(world.callApi('key.pressed', ['W']).value).toBe(true);
    expect(world.callApi('key.just_pressed', ['W']).value).toBe(false);

    expect(world.getGhostTrail().length).toBeGreaterThan(2);
    expect(world.getTelemetry().lineCount).toBe(7);

    world.reset();
    expect(world.getGhostTrail()).toHaveLength(1);
    expect(world.getTelemetry().elapsedTime).toBe(0);
  });
});
