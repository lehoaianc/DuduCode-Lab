import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROBOT_CONFIG,
  DEFAULT_TICK_HZ,
  Physics2DWorld,
  TickVM,
  getColorSensorSampleLocalM,
  getDistanceSensorEyeLocalM,
  getLineFollowerLocalM,
  getRobotColliderProfile,
  parse,
  type RobotConfig,
} from '../../src/engine';
import { createEmptyFieldLayout, createFieldElement, compileFieldToArenaConfig } from '../../src/arena/fieldTypes';

const DT = 1 / DEFAULT_TICK_HZ;

function runProgramWithSettle(source: string, config: RobotConfig, layout = createEmptyFieldLayout()) {
  const world = new Physics2DWorld(config, compileFieldToArenaConfig(layout, { infiniteBattery: true }));
  const vm = new TickVM(parse(source), world);
  let ticks = 0;
  while (vm.status !== 'completed' && vm.status !== 'error' && ticks < 400) {
    vm.tick(DT);
    world.step(DT);
    ticks++;
  }
  world.stopDrive();
  let settleTicks = 0;
  while (world.hasActiveSettleWork() && settleTicks < 100) {
    world.step(DT);
    settleTicks++;
  }
  return { world, vm, ticks, settleTicks };
}

describe('Sandbox Physics Audit — Sequential Execution & Drivetrain Differentiation', () => {
  it('executes sequential drive -> turn -> reverse -> forward strictly line by line with crisp in-place turns', () => {
    const logs: string[] = [];
    const source = `
wheels.drive(60)
wait(0.8)
wheels.drive(0)
print("A", gps.x(), gps.y(), gps.angle())
wheels.turn(90)
print("B", gps.x(), gps.y(), gps.angle())
wheels.drive(-40)
wait(0.5)
wheels.drive(80)
wait(0.5)
wheels.drive(0)
print("C", gps.x(), gps.y(), gps.angle())
`;
    const cfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      sensors: { ...DEFAULT_ROBOT_CONFIG.sensors, gps: true },
    };
    const world = new Physics2DWorld(cfg, compileFieldToArenaConfig(createEmptyFieldLayout()));
    world.setPrintHandler((text) => logs.push(text));
    const vm = new TickVM(parse(source), world);

    let step = 0;
    while (vm.status !== 'completed' && step < 400) {
      vm.tick(DT);
      world.step(DT);
      step++;
    }

    expect(vm.status).toBe('completed');
    expect(logs).toHaveLength(3);

    const parseNums = (s: string) => s.split(' ').slice(1).map(Number);
    const [ax, ay, aDeg] = parseNums(logs[0]);
    const [bx, by, bDeg] = parseNums(logs[1]);
    const [cx, cy, cDeg] = parseNums(logs[2]);

    // Segment 1 moved along +X East only
    expect(ax).toBeGreaterThan(100);
    expect(ay).toBeCloseTo(180, 1);
    expect(aDeg).toBeCloseTo(0, 1);

    // Blocking wheels.turn(90) pivoted cleanly in place to 90 deg North with minimal drift
    expect(bDeg).toBeCloseTo(90, 1);
    expect(Math.hypot(bx - ax, by - ay)).toBeLessThan(3.5);

    // Reverse (-40 for 0.5s) then Forward (80 for 0.5s) ends net North of turn point B along +Y
    expect(cDeg).toBeCloseTo(90, 1);
    expect(cx).toBeCloseTo(bx, 1);
    expect(cy).toBeGreaterThan(by + 15);
  });

  it('pivots cleanly in place even if wheels.turn(90) is called without wheels.drive(0) beforehand', () => {
    const source = `
wheels.drive(75)
wait(0.5)
wheels.turn(90)
`;
    const { world, vm } = runProgramWithSettle(source, DEFAULT_ROBOT_CONFIG);
    expect(vm.status).toBe('completed');
    const snap = world.getRobotSnapshot();
    expect(snap.headingRad).toBeCloseTo(Math.PI / 2, 2);
  });

  it('produces subtle, distinct handling feel across grip, omni, mecanum, and treads', () => {
    const startPos = { x: 0.7, y: 1.8 };
    const configs = {
      grip: { ...DEFAULT_ROBOT_CONFIG, drivetrain: 'grip' as const },
      omni: { ...DEFAULT_ROBOT_CONFIG, drivetrain: 'omni' as const },
      mecanum: { ...DEFAULT_ROBOT_CONFIG, drivetrain: 'mecanum' as const },
      treads: { ...DEFAULT_ROBOT_CONFIG, drivetrain: 'treads' as const },
    };

    const runCoastTest = (cfg: RobotConfig, onSlipZone = false) => {
      const world = new Physics2DWorld(cfg, {
        widthM: 3.6,
        heightM: 3.6,
        startPose: { position: startPos, headingRad: 0 },
        surfaceZones: onSlipZone
          ? [{ kind: 'ice', x: 1.8, y: 1.8, widthM: 3.2, heightM: 3.2 }]
          : [],
      });
      world.callApi('wheels.drive', [90]);
      for (let i = 0; i < 15; i++) world.step(DT);
      const xBrake = world.getRobotSnapshot().x;
      world.callApi('wheels.drive', [0]);
      for (let i = 0; i < 15; i++) world.step(DT);
      return { coast: world.getRobotSnapshot().x - xBrake, distDriven: xBrake - startPos.x };
    };

    const normalTreads = runCoastTest(configs.treads, false);
    const normalGrip = runCoastTest(configs.grip, false);
    const normalOmni = runCoastTest(configs.omni, false);

    // Omni has lighter roller coast on brake; Treads have deliberate heavy speed
    expect(normalOmni.coast).toBeGreaterThan(normalGrip.coast);
    expect(normalTreads.distDriven).toBeLessThan(normalGrip.distDriven);

    // On a slip zone hit at cruising speed, Treads stop dead (0 slide), Grip brakes steadily, and Omni coasts furthest
    const cruiseAndBrakeOnIce = (cfg: RobotConfig) => {
      const world = new Physics2DWorld(cfg, {
        widthM: 3.6,
        heightM: 3.6,
        startPose: { position: { x: 0.6, y: 1.8 }, headingRad: 0 },
        surfaceZones: [{ kind: 'ice', x: 2.1, y: 1.8, widthM: 1.8, heightM: 2.0 }],
      });
      world.callApi('wheels.drive', [100]);
      for (let i = 0; i < 20; i++) world.step(DT);
      const xBrake = world.getRobotSnapshot().x;
      world.callApi('wheels.drive', [0]);
      for (let i = 0; i < 20; i++) world.step(DT);
      return world.getRobotSnapshot().x - xBrake;
    };

    const slipTreads = cruiseAndBrakeOnIce(configs.treads);
    const slipGrip = cruiseAndBrakeOnIce(configs.grip);
    const slipOmni = cruiseAndBrakeOnIce(configs.omni);
    expect(slipTreads).toBeLessThan(slipGrip);
    expect(slipGrip).toBeLessThan(slipOmni);
  });
});

describe('Sandbox Physics Audit — Catapult Settle & Pusher Plow U-Scoop Herding', () => {
  it('completes catapult projectile flight & reload smoothly during settle when launched on last line', () => {
    const cfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    };
    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
      elements: [
        createFieldElement('game_ball', 1.25, 1.8, { color: 'red' }),
        createFieldElement('game_ball', 1.5, 1.8, { color: 'yellow' }),
      ],
    };

    const source = `
intake.on()
wheels.drive(80)
wait(1.2)
wheels.drive(0)
intake.off()
catapult.launch()
`;
    const world = new Physics2DWorld(cfg, compileFieldToArenaConfig(layout, { infiniteBattery: true }));
    const vm = new TickVM(parse(source), world);

    let ticks = 0;
    while (vm.status !== 'completed' && ticks < 200) {
      vm.tick(DT);
      world.step(DT);
      ticks++;
    }
    expect(vm.status).toBe('completed');
    // Immediately after EOF on launch(), settle work must still be active
    expect(world.hasActiveSettleWork()).toBe(true);
    expect(world.getProjectiles().length).toBeGreaterThan(0);

    // Post-completion settle finishes both ball trajectories and catapult reload
    let settleTicks = 0;
    while (world.hasActiveSettleWork() && settleTicks < 90) {
      world.step(DT);
      settleTicks++;
    }
    expect(world.hasActiveSettleWork()).toBe(false);
    expect(world.getProjectiles()).toHaveLength(0);
    const snap = world.getRobotSnapshot();
    expect(snap.catapultReady).toBe(true);
    expect(world.getObjects().every((o) => !o.inFlight && !o.collected)).toBe(true);
  });

  it('finishes moving ramp balls to rear scoop when intake.off() runs at EOF', () => {
    const cfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    };
    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.38, 1.8, { color: 'red' })],
    };
    const { world } = runProgramWithSettle(
      'intake.on()\nwheels.drive(80)\nwait(0.75)\nwheels.drive(0)\nintake.off()\n',
      cfg,
      layout
    );
    const snap = world.getRobotSnapshot();
    expect(snap.intakeCount).toBe(1);
    expect(snap.cargoItems[0].progress).toBe(1);
  });

  it('herds 4 balls inside Pusher Plow U-scoop and retains them cleanly across turns with zero clipping', () => {
    const cfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'pusher_plow',
      topTool: 'none',
    };
    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
      elements: [
        createFieldElement('game_ball', 1.32, 1.72, { color: 'red' }),
        createFieldElement('game_ball', 1.32, 1.88, { color: 'blue' }),
        createFieldElement('game_ball', 1.46, 1.76, { color: 'yellow' }),
        createFieldElement('game_ball', 1.46, 1.86, { color: 'red' }),
      ],
    };

    const source = `
wheels.drive(70)
wait(1.0)
wheels.drive(0)
wheels.turn(45)
wheels.drive(60)
wait(0.6)
wheels.drive(0)
`;
    const { world } = runProgramWithSettle(source, cfg, layout);
    const snap = world.getRobotSnapshot();
    const profile = getRobotColliderProfile(cfg, { clawClosed: false, holding: false, liftLevel: 0 });
    expect(profile.colliders.filter((c) => c.role === 'tool_solid')).toHaveLength(3);

    const fx = Math.cos(snap.headingRad);
    const fy = Math.sin(snap.headingRad);
    const lx = -fy;
    const ly = fx;

    const wingTipFwd = profile.maxFwdM;
    const bladeFrontFwd = profile.colliders.find((c) => c.role === 'tool_solid' && c.minLat < -0.1 && c.maxLat > 0.1)!.maxFwd;

    for (const obj of world.getObjects()) {
      const dx = obj.x - snap.x;
      const dy = obj.y - snap.y;
      const fwd = dx * fx + dy * fy;
      const lat = dx * lx + dy * ly;
      // Every herded ball remains ahead of the main plow blade (zero clipping inside blade or chassis)
      expect(fwd).toBeGreaterThan(bladeFrontFwd + obj.radiusM - 0.015);
      // Balls stay herded close in front of the scoop (never lost far off behind or sideways)
      expect(fwd).toBeLessThan(wingTipFwd + 0.35);
      expect(Math.abs(lat)).toBeLessThan(0.28);
    }
  });
});

describe('Sandbox Physics Audit — Sensor Origins & Calibrated Readings', () => {
  it('emits a lower fixed-slope 3D distance ray with zero fake floating hits above low pieces', () => {
    const centerCfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: true, color: false, lineFollower: false, gps: false },
    };
    const liftCfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
      sensors: { distance: true, color: false, lineFollower: false, gps: false },
    };

    const centerEye = getDistanceSensorEyeLocalM(centerCfg);
    const liftEye = getDistanceSensorEyeLocalM(liftCfg);
    expect(centerEye.latM).toBe(0);
    expect(centerEye.heightM).toBeLessThan(0.2);
    expect(liftEye.latM).toBeLessThan(-0.1);

    // 1. A close low Game Ball (top 9.6 cm) well below the ~18 cm beam is NOT faked-hit in mid-air;
    // the 0.12-slope beam clears it and reaches its floor cutoff (~155 cm ahead)
    const nearBallLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 1.0, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.45, 1.8, { color: 'red' })],
    };
    const nearBallRead = new Physics2DWorld(
      centerCfg,
      compileFieldToArenaConfig(nearBallLayout)
    ).getSensorReadings();
    expect(nearBallRead.distanceRay.originY).toBeCloseTo(1.8, 5);
    expect(nearBallRead.distanceRay.originHeightM).toBeCloseTo(centerEye.heightM, 5);
    expect(nearBallRead.distanceRay.hitX).toBeGreaterThan(2.5);
    expect(nearBallRead.distanceRay.hitX).toBeLessThan(2.9);
    expect(nearBallRead.distanceCm).toBeCloseTo(155.3, 0);

    // 2. A farther Game Ball (~1.1 m ahead) where the descending 0.12 ray physically reaches ball height IS hit cleanly
    const farBallLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.4, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.65, 1.8, { color: 'red' })],
    };
    const farBallRead = new Physics2DWorld(
      centerCfg,
      compileFieldToArenaConfig(farBallLayout)
    ).getSensorReadings();
    expect(farBallRead.distanceRay.hitX).toBeGreaterThan(1.65 - 0.05);
    expect(farBallRead.distanceRay.hitX).toBeLessThan(1.65);
    const farBallSlope =
      (farBallRead.distanceRay.originHeightM - farBallRead.distanceRay.hitHeightM) /
      (farBallRead.distanceCm / 100);
    expect(farBallSlope).toBeCloseTo(0.12, 3);

    // 3. A Heavy Crate or stacked ball in close range physically intersects the 3D beam at identical 0.12 slope
    const crateLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 1.0, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('heavy_crate', 1.75, 1.8)],
    };
    const crateRead = new Physics2DWorld(
      centerCfg,
      compileFieldToArenaConfig(crateLayout)
    ).getSensorReadings();
    const crateHalf = 0.125 * 1.85 * 0.5;
    expect(crateRead.distanceRay.hitX).toBeCloseTo(1.75 - crateHalf, 3);
    const crateSlope =
      (crateRead.distanceRay.originHeightM - crateRead.distanceRay.hitHeightM) /
      (crateRead.distanceCm / 100);
    expect(crateSlope).toBeCloseTo(0.12, 3);

    // Side-mounted Lift distance sensor sits outboard along -lat, clearing narrow center ball to hit open floor farther out
    const liftRead = new Physics2DWorld(
      liftCfg,
      compileFieldToArenaConfig(farBallLayout)
    ).getSensorReadings();
    expect(liftRead.distanceRay.originY).toBeCloseTo(1.8 + liftEye.latM, 5);
    expect(liftRead.distanceCm).toBeGreaterThan(farBallRead.distanceCm + 25);
  });

  it('catches catapult shots across near/mid/far hoop rim entries and keeps balls inside stacked baskets', () => {
    const cfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    };

    for (const basketX of [1.78, 2.05, 2.28]) {
      const basket = createFieldElement('catapult_basket', basketX, 1.8, { color: 'red' });
      const layout = {
        ...createEmptyFieldLayout(),
        startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
        elements: [
          createFieldElement('game_ball', 1.15, 1.8, { color: 'red' }),
          createFieldElement('game_ball', 1.28, 1.8, { color: 'red' }),
          basket,
        ],
      };

      const world = new Physics2DWorld(cfg, compileFieldToArenaConfig(layout, { infiniteBattery: true }));
      world.callApi('intake.on', []);
      for (let i = 0; i < 6; i++) world.step(DT);
      expect(world.callApi('intake.count', []).value).toBe(2);

      expect(world.callApi('catapult.launch', []).value).toBe(true);
      expect(world.getProjectiles().every((p) => p.targetHeightM < 0.05)).toBe(true);

      // Step through flight & extra settle + drive bump toward basket
      for (let i = 0; i < 30; i++) world.step(DT);
      world.callApi('wheels.drive', [80]);
      for (let i = 0; i < 15; i++) world.step(DT);

      expect(world.getGoalScores()[basket.id]).toBe(2);
      for (const ball of world.getObjects()) {
        expect(ball.containedBasketId).toBe(basket.id);
        expect(Math.hypot(ball.x - basket.x, ball.y - basket.y)).toBeLessThan(basket.radiusM);
      }
    }

    // Basket stacked on L1 elevated goal also retains caught balls inside without sinking
    const stand = createFieldElement('elevated_goal', 1.98, 1.8, { tier: 1, color: 'red' });
    const stackedBasket = createFieldElement('catapult_basket', 1.98, 1.8, {
      color: 'red',
      baseY: 0.18,
      supportId: stand.id,
    });
    const stackedLayout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [createFieldElement('game_ball', 1.15, 1.8, { color: 'red' }), stand, stackedBasket],
    };
    const stackedWorld = new Physics2DWorld(cfg, compileFieldToArenaConfig(stackedLayout, { infiniteBattery: true }));
    stackedWorld.callApi('intake.on', []);
    for (let i = 0; i < 6; i++) stackedWorld.step(DT);
    expect(stackedWorld.callApi('catapult.launch', []).value).toBe(true);
    for (let i = 0; i < 30; i++) stackedWorld.step(DT);
    const ball = stackedWorld.getObjects().find((o) => o.kind === 'ball')!;
    expect(ball.containedBasketId).toBe(stackedBasket.id);
    expect(ball.baseY).toBeCloseTo(0.18 + 0.024, 3);
    expect(stackedWorld.getGoalScores()[stackedBasket.id]).toBe(1);
  });

  it('updates liftLevel progressively during lift.set_level so robot drives past ground stand', () => {
    const cfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
    };
    const goal = createFieldElement('elevated_goal', 1.56, 1.8, { tier: 1, color: 'red' });
    const ball = createFieldElement('game_ball', 1.21, 1.8, { color: 'red' });
    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 0.9, y: 1.8 }, headingRad: 0 },
      elements: [ball, goal],
    };

    const { world, vm } = runProgramWithSettle(
      'claw.grab()\nwheels.drive(80)\nlift.set_level(2)\nwheels.drive(0)\nclaw.release()\n',
      cfg,
      layout
    );
    expect(vm.status).toBe('completed');
    const snap = world.getRobotSnapshot();
    expect(snap.x).toBeGreaterThan(1.0);
    expect(snap.liftHeightCm).toBe(30);
    expect(world.getGoalScores()[goal.id]).toBe(1);
  });

  it('aligns Color Sensor and Line Follower sample origins with CAD mount geometry', () => {
    const intakeCfg: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'roller_intake',
      sensors: { distance: false, color: true, lineFollower: true, gps: true },
    };
    const colorLocal = getColorSensorSampleLocalM(intakeCfg);
    const lineLocal = getLineFollowerLocalM(intakeCfg);
    expect(colorLocal.fwdM).toBeGreaterThan(0.32);
    expect(lineLocal.channelOffsetM).toBeCloseTo(0.13 * 0.245, 4);

    const layout = {
      ...createEmptyFieldLayout(),
      startPose: { position: { x: 1.0, y: 1.8 }, headingRad: 0 },
      elements: [
        createFieldElement('game_ball', 1.0 + colorLocal.fwdM, 1.8, { color: 'blue' }),
        createFieldElement('line_straight', 1.0 + lineLocal.fwdM, 1.8, { rotationRad: Math.PI / 2 }),
      ],
    };
    const world = new Physics2DWorld(intakeCfg, compileFieldToArenaConfig(layout));
    expect(world.callApi('color.read', []).value).toBe('blue');
    expect(world.callApi('color.has_object', []).value).toBe(true);
    expect(world.callApi('line.on_line', []).value).toBe(true);
    expect(world.callApi('gps.x', []).value).toBeCloseTo(100, 1);
  });
});
