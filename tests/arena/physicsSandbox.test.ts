import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROBOT_CONFIG,
  Physics2DWorld,
  getRobotColliderProfile,
  type RobotConfig,
} from '../../src/engine';
import {
  compileFieldToArenaConfig,
  createEmptyFieldLayout,
  createFieldElement,
} from '../../src/arena/fieldTypes';
import { en, vi } from '../../src/i18n';

const DT = 1 / 30;

function stepMany(world: Physics2DWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) world.step(DT);
}

describe('Physics2D — Sandbox Elements & All 18 Parts', () => {
  it('enforces game_ball vs metal_cube rules across roller_intake and magnetic_picker', () => {
    const ball = createFieldElement('game_ball', 1.15, 1.83, { color: 'red' });
    const metal = createFieldElement('metal_cube', 1.25, 1.83, { color: 'blue' });
    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.83 }, headingRad: 0 },
      elements: [ball, metal],
    };

    // Roller intake collects balls but ignores metal cubes
    const intakeConfig: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
    };
    const intakeWorld = new Physics2DWorld(intakeConfig, compileFieldToArenaConfig(layout));
    intakeWorld.callApi('intake.on', []);
    intakeWorld.callApi('wheels.drive', [80]);
    stepMany(intakeWorld, 20);
    expect(intakeWorld.callApi('intake.count', []).value).toBe(1);

    // Magnetic picker grabs metal cubes but NOT balls
    const magnetConfig: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'magnetic_picker',
    };
    const ballOnlyLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.83 }, headingRad: 0 },
      elements: [ball],
    };
    const magnetBallWorld = new Physics2DWorld(
      magnetConfig,
      compileFieldToArenaConfig(ballOnlyLayout)
    );
    magnetBallWorld.callApi('magnet.down', []);
    expect(magnetBallWorld.callApi('magnet.on', []).value).toBe(false);

    const metalOnlyLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.83 }, headingRad: 0 },
      elements: [createFieldElement('metal_cube', 1.16, 1.83, { color: 'blue' })],
    };
    const magnetMetalWorld = new Physics2DWorld(
      magnetConfig,
      compileFieldToArenaConfig(metalOnlyLayout)
    );
    magnetMetalWorld.callApi('magnet.down', []);
    expect(magnetMetalWorld.callApi('magnet.on', []).value).toBe(true);
    expect(magnetMetalWorld.callApi('magnet.is_holding', []).value).toBe(true);
  });

  it('launches catapult projectiles over low barriers into a catapult_basket', () => {
    const ball = createFieldElement('game_ball', 1.05, 1.83, { color: 'red' });
    const barrier = createFieldElement('low_barrier', 1.55, 1.83, {
      rotationRad: Math.PI / 2,
    });
    const basket = createFieldElement('catapult_basket', 2.08, 1.83, { color: 'red' });

    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.85, y: 1.83 }, headingRad: 0 },
      elements: [ball, barrier, basket],
    };

    const config: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    };
    const world = new Physics2DWorld(config, compileFieldToArenaConfig(layout));
    world.callApi('intake.on', []);
    stepMany(world, 2);
    expect(world.callApi('intake.count', []).value).toBe(1);

    expect(world.callApi('catapult.launch', []).value).toBe(true);
    expect(world.getProjectiles()).toHaveLength(1);

    // Step through flight (0.45s = 14 ticks)
    stepMany(world, 16);
    expect(world.getProjectiles()).toHaveLength(0);
    expect(world.getGoalScores()[basket.id]).toBe(1);
  });

  it('scores on elevated_goal only when linear_slide_lift meets tier requirement using game_cube', () => {
    const cube = createFieldElement('game_cube', 1.16, 1.83, { color: 'blue' });
    const goal = createFieldElement('elevated_goal', 1.6, 1.83, { tier: 2, color: 'blue' });

    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.83 }, headingRad: 0 },
      elements: [cube, goal],
    };

    const config: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
    };
    const world = new Physics2DWorld(config, compileFieldToArenaConfig(layout));
    expect(world.callApi('claw.grab', []).value).toBe(true);

    // Drive up to the elevated goal stand
    world.callApi('wheels.drive', [80]);
    stepMany(world, 20);
    world.callApi('wheels.drive', [0]);

    // Raise lift to L2
    world.callApi('lift.set_level', [2]);
    stepMany(world, 16);
    expect(world.callApi('lift.height', []).value).toBe(30);

    world.callApi('claw.release', []);
    expect(world.getGoalScores()[goal.id]).toBe(1);
  });

  it('detects rotated OBB walls with distance sensor and tracks straight + curved line paths', () => {
    const rotatedWall = createFieldElement('wall', 2.0, 1.83, { rotationRad: Math.PI / 4 });
    const straightLine = createFieldElement('line_straight', 1.0, 1.83, { rotationRad: 0 });
    const curveLine = createFieldElement('line_curve', 1.61, 1.83, { rotationRad: 0 });

    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.83 }, headingRad: 0 },
      elements: [rotatedWall, straightLine, curveLine],
    };

    const config: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      sensors: { distance: true, color: false, lineFollower: true, gps: true },
    };

    const world = new Physics2DWorld(config, compileFieldToArenaConfig(layout));
    const dist = Number(world.callApi('sensor.distance', []).value);
    expect(dist).toBeGreaterThan(30);
    expect(dist).toBeLessThan(120);

    expect(world.callApi('line.on_line', []).value).toBe(true);
    expect(Math.abs(Number(world.callApi('line.offset', []).value))).toBeLessThan(0.2);

    // Check curve detection with under-nose 3-channel IR sensor positioned on arc midpoint
    const sensorBarFwdM = (0.72 - 0.08) * 0.245;
    const curveOnly = {
      ...createEmptyFieldLayout(),
      startPose: {
        position: {
          x: 1.0 + 0.6 * (Math.SQRT1_2 - 0.5) - sensorBarFwdM,
          y: 1.0 + 0.6 * (Math.SQRT1_2 - 0.5),
        },
        headingRad: 0,
      },
      elements: [createFieldElement('line_curve', 1.0, 1.0, { rotationRad: 0 })],
    };
    const curveWorld = new Physics2DWorld(config, compileFieldToArenaConfig(curveOnly));
    expect(curveWorld.callApi('line.on_line', []).value).toBe(true);
  });

  it('respects infiniteBattery option in Sandbox mode', () => {
    const layout = createEmptyFieldLayout();
    const world = new Physics2DWorld(
      DEFAULT_ROBOT_CONFIG,
      compileFieldToArenaConfig(layout, { infiniteBattery: true })
    );
    world.callApi('wheels.drive', [100]);
    stepMany(world, 60);
    expect(world.getTelemetry().batteryUsedPct).toBe(0);
  });

  it('supports setManualDrive forward, turn, and instant stop without turn overshoot and keeps EN/VI gamepad keys in parity', () => {
    const layout = createEmptyFieldLayout();
    const world = new Physics2DWorld(DEFAULT_ROBOT_CONFIG, compileFieldToArenaConfig(layout));
    const startSnap = world.getRobotSnapshot();

    // Drive forward and turn left smoothly
    for (let i = 0; i < 10; i++) {
      world.setManualDrive(85, 1, 0, DT);
      world.step(DT);
    }
    const midSnap = world.getRobotSnapshot();
    expect(midSnap.x).toBeGreaterThan(startSnap.x + 0.05);
    expect(midSnap.headingRad).toBeGreaterThan(startSnap.headingRad + 0.1);

    // Release drive/turn cleanly: heading stays steady without overshoot
    world.setManualDrive(0, 0, 0, DT);
    stepMany(world, 15);
    const stopSnap = world.getRobotSnapshot();
    expect(stopSnap.headingRad).toBeCloseTo(midSnap.headingRad, 4);
    expect(Math.hypot(stopSnap.vx, stopSnap.vy)).toBeLessThan(0.01);

    expect(Object.keys(vi.sandbox.gamepad)).toEqual(Object.keys(en.sandbox.gamepad));
    expect(Object.keys(vi.sandbox.controls)).toEqual(Object.keys(en.sandbox.controls));
  });

  it('prevents clipping when pushing balls with inactive roller_intake and animates bay/catapult cargo when active', () => {
    const intakeConfig: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
    };
    const profile = getRobotColliderProfile(intakeConfig, {
      clawClosed: false,
      holding: false,
      liftLevel: 0,
    });
    const drumFront = profile.intakeMouth!.drumFrontFwdM;

    // 1. Inactive roller intake MUST push front ball externally without clipping inside drum
    const pushLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.32, 1.8, { color: 'red' })],
    };
    const pushWorld = new Physics2DWorld(intakeConfig, compileFieldToArenaConfig(pushLayout));
    pushWorld.callApi('wheels.drive', [80]);
    stepMany(pushWorld, 24);
    const snapPush = pushWorld.getRobotSnapshot();
    const pushedBall = pushWorld.getObjects()[0];
    expect(pushWorld.callApi('intake.count', []).value).toBe(0);
    expect(pushedBall.collected).toBe(false);
    expect(pushedBall.x - snapPush.x).toBeGreaterThanOrEqual(drumFront + pushedBall.radiusM - 0.012);

    // 2. Active roller intake REJECTS balls touching the side wall/cheek from outside the mouth
    const sideBallLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.15, 2.02, { color: 'blue' })],
    };
    const sideWorld = new Physics2DWorld(intakeConfig, compileFieldToArenaConfig(sideBallLayout));
    sideWorld.callApi('intake.on', []);
    stepMany(sideWorld, 6);
    expect(sideWorld.callApi('intake.count', []).value).toBe(0);

    // 3. Active roller intake collects centered front ball into animated 'bay' cargo
    const collectWorld = new Physics2DWorld(intakeConfig, compileFieldToArenaConfig(pushLayout));
    collectWorld.callApi('intake.on', []);
    collectWorld.callApi('wheels.drive', [80]);
    stepMany(collectWorld, 10);
    expect(collectWorld.callApi('intake.count', []).value).toBe(1);
    const snapMid = collectWorld.getRobotSnapshot();
    expect(snapMid.cargoItems).toHaveLength(1);
    expect(snapMid.cargoItems[0].mode).toBe('bay');
    expect(snapMid.cargoItems[0].progress).toBeGreaterThan(0);
    stepMany(collectWorld, 15);
    expect(collectWorld.getRobotSnapshot().cargoItems[0].progress).toBeCloseTo(1, 3);

    // 4. Roller intake + catapult_launcher transfers up to 2 balls up the ramp to the rear scoop
    const catConfig: RobotConfig = { ...intakeConfig, topTool: 'catapult_launcher' };
    const twoBallsLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [
        createFieldElement('game_ball', 1.32, 1.8, { color: 'red' }),
        createFieldElement('game_ball', 1.54, 1.8, { color: 'yellow' }),
        createFieldElement('game_ball', 1.76, 1.8, { color: 'blue' }),
      ],
    };
    const catWorld = new Physics2DWorld(catConfig, compileFieldToArenaConfig(twoBallsLayout));
    catWorld.callApi('intake.on', []);
    catWorld.callApi('wheels.drive', [80]);
    stepMany(catWorld, 45);
    expect(catWorld.callApi('intake.count', []).value).toBe(2);
    expect(catWorld.getRobotSnapshot().cargoItems).toHaveLength(2);
    expect(catWorld.getRobotSnapshot().cargoItems[0].mode).toBe('catapult');
    expect(catWorld.getRobotSnapshot().cargoItems[0].progress).toBeCloseTo(1, 2);
    expect(() => catWorld.callApi('intake.reverse', [])).toThrowError(
      'errors.runtime.missingHardware'
    );
  });

  it('enforces exclusive tool piece rules, directional grab pockets, and zero-clipping held-object pushes', () => {
    // 1. Servo claw REJECTS metal_cube and side balls, GRABS centered game_cube/game_ball
    const clawConfig: RobotConfig = { ...DEFAULT_ROBOT_CONFIG, frontTool: 'servo_claw' };
    const profile = getRobotColliderProfile(clawConfig, {
      clawClosed: true,
      holding: true,
      liftLevel: 0,
    });
    const metalFrontLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('metal_cube', 1.16, 1.8, { color: 'blue' })],
    };
    const metalClawWorld = new Physics2DWorld(clawConfig, compileFieldToArenaConfig(metalFrontLayout));
    expect(metalClawWorld.callApi('claw.grab', []).value).toBe(false);

    const gameCubeLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_cube', 1.16, 1.8, { color: 'yellow' })],
    };
    const cubeClawWorld = new Physics2DWorld(clawConfig, compileFieldToArenaConfig(gameCubeLayout));
    expect(cubeClawWorld.callApi('claw.grab', []).value).toBe(true);
    expect(cubeClawWorld.callApi('claw.is_holding', []).value).toBe(true);

    const sideClawLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 1.0, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.15, 2.02, { color: 'red' })],
    };
    const sideClawWorld = new Physics2DWorld(clawConfig, compileFieldToArenaConfig(sideClawLayout));
    expect(sideClawWorld.callApi('claw.grab', []).value).toBe(false);

    const wallClawLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 3.05, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 3.35, 1.8, { color: 'red' })],
    };
    const wallClawWorld = new Physics2DWorld(clawConfig, compileFieldToArenaConfig(wallClawLayout));
    expect(wallClawWorld.callApi('claw.grab', []).value).toBe(true);
    wallClawWorld.callApi('wheels.drive', [100]);
    stepMany(wallClawWorld, 25);
    const heldBall = wallClawWorld.getObjects()[0];
    expect(heldBall.x).toBeLessThanOrEqual(wallClawWorld.arena.widthM - heldBall.radiusM + 1e-4);
    expect(heldBall.x - wallClawWorld.getRobotSnapshot().x).toBeCloseTo(profile.clawPocket!.gripFwdM, 2);

    // 2. Magnetic picker REJECTS game_cube/side metal_cube and pushes other metal_cubes with zero clipping
    const magnetConfig: RobotConfig = { ...DEFAULT_ROBOT_CONFIG, frontTool: 'magnetic_picker' };
    const magGameCubeWorld = new Physics2DWorld(
      magnetConfig,
      compileFieldToArenaConfig(gameCubeLayout)
    );
    magGameCubeWorld.callApi('magnet.down', []);
    expect(magGameCubeWorld.callApi('magnet.on', []).value).toBe(false);

    const magSideLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 1.0, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('metal_cube', 1.25, 2.02, { color: 'yellow' })],
    };
    const magSideWorld = new Physics2DWorld(magnetConfig, compileFieldToArenaConfig(magSideLayout));
    magSideWorld.callApi('magnet.down', []);
    expect(magSideWorld.callApi('magnet.on', []).value).toBe(false);

    const heldMagnetChainLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 1.0, y: 1.8 }, headingRad: 0 },
      elements: [
        createFieldElement('metal_cube', 1.27, 1.8, { color: 'blue' }),
        createFieldElement('metal_cube', 1.44, 1.8, { color: 'red' }),
      ],
    };
    const heldMagnetWorld = new Physics2DWorld(
      magnetConfig,
      compileFieldToArenaConfig(heldMagnetChainLayout)
    );
    heldMagnetWorld.callApi('magnet.down', []);
    expect(heldMagnetWorld.callApi('magnet.on', []).value).toBe(true);
    heldMagnetWorld.callApi('wheels.drive', [80]);
    stepMany(heldMagnetWorld, 20);
    const [mHeld, mFloor] = heldMagnetWorld.getObjects();
    const minSep = mHeld.radiusM * 1.85;
    expect(Math.abs(mFloor.x - mHeld.x)).toBeGreaterThanOrEqual(minSep - 0.01);

    // 3. Ball-into-ball pushing & wall clamping never cause clipping
    const twoBallsLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 2.8, y: 1.8 }, headingRad: 0 },
      elements: [
        createFieldElement('game_ball', 3.25, 1.8, { color: 'red' }),
        createFieldElement('game_ball', 3.46, 1.8, { color: 'blue' }),
      ],
    };
    const chainWorld = new Physics2DWorld(
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'pusher_plow' },
      compileFieldToArenaConfig(twoBallsLayout)
    );
    chainWorld.callApi('wheels.drive', [90]);
    stepMany(chainWorld, 30);
    const [b1, b2] = chainWorld.getObjects();
    expect(b2.x).toBeLessThanOrEqual(chainWorld.arena.widthM - b2.radiusM + 1e-4);
    expect(Math.hypot(b2.x - b1.x, b2.y - b1.y)).toBeGreaterThanOrEqual(b1.radiusM + b2.radiusM - 0.01);
  });
});
