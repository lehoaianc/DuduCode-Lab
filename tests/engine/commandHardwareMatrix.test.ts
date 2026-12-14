import { describe, expect, it } from 'vitest';
import { compileFieldToArenaConfig, FIELD_HEIGHT_M, FIELD_WIDTH_M } from '../../src/arena/fieldTypes';
import {
  CHASSIS_IDS,
  DEFAULT_TICK_HZ,
  DRIVETRAIN_IDS,
  FRONT_TOOL_IDS,
  Physics2DWorld,
  TickVM,
  checkPreFlight,
  parse,
  type ArenaConfig,
  type RobotConfig,
  type SensorToggleMap,
} from '../../src/engine';
import {
  MISSION_CATALOG,
  createMissionTracker,
  evaluateMissionProgress,
} from '../../src/missions';

const DT = 1 / DEFAULT_TICK_HZ;
const ALL_SENSORS: SensorToggleMap = {
  distance: true,
  color: true,
  lineFollower: true,
  gps: true,
};

function runVmScript(
  config: RobotConfig,
  arena: ArenaConfig,
  source: string,
  maxTicks = 600
) {
  const program = parse(source);
  const preflight = checkPreFlight(program, config);
  expect(preflight.ok).toBe(true);

  const world = new Physics2DWorld(config, arena);
  const logs: string[] = [];
  world.setPrintHandler((msg) => logs.push(msg));
  const vm = new TickVM(program, world);

  let ticks = 0;
  while (vm.status !== 'completed' && vm.status !== 'error' && ticks < maxTicks) {
    vm.tick(DT);
    world.step(DT);
    ticks++;
  }
  world.stopDrive();
  for (let i = 0; i < 40 && world.hasActiveSettleWork(); i++) {
    world.step(DT);
  }
  return { world, vm, logs, ticks };
}

describe('Command & Hardware Combination Matrix — Zero Execution Bugs', () => {
  it('drives forward/backward and turns left/right across all 4 chassis x 4 drivetrains with all 4 sensors mounted', () => {
    for (const chassis of CHASSIS_IDS) {
      for (const drivetrain of DRIVETRAIN_IDS) {
        const config: RobotConfig = {
          chassis,
          drivetrain,
          frontTool: 'none',
          topTool: 'none',
          sensors: ALL_SENSORS,
        };
        const code = [
          'x0 = gps.x()',
          'a0 = gps.angle()',
          'wheels.drive(80)',
          'wait(0.6)',
          'wheels.drive(0)',
          'x1 = gps.x()',
          'wheels.turn(90)',
          'a1 = gps.angle()',
          'wheels.turn(-45)',
          'a2 = gps.angle()',
          'wheels.drive(-70)',
          'wait(0.4)',
          'wheels.drive(0)',
        ].join('\n');

        const { world, vm } = runVmScript(config, {
          widthM: FIELD_WIDTH_M,
          heightM: FIELD_HEIGHT_M,
          startPose: { position: { x: 1.2, y: 1.8 }, headingRad: 0 },
          infiniteBattery: true,
        }, code);

        expect(vm.status).toBe('completed');
        const vars = vm.getVariables();
        expect(Number(vars.x1)).toBeGreaterThan(Number(vars.x0) + 15);
        expect(Number(vars.a0)).toBeCloseTo(0, 1);
        expect(Number(vars.a1)).toBeCloseTo(90, 0);
        expect(Number(vars.a2)).toBeCloseTo(45, 0);
        expect(world.getRobotSnapshot().y).toBeLessThan(1.8);
      }
    }
  });

  it('strafes cleanly with Mecanum across all 4 chassis and rejects wheels.strafe on non-holonomic drivetrains', () => {
    for (const chassis of CHASSIS_IDS) {
      const cfg: RobotConfig = {
        chassis,
        drivetrain: 'mecanum',
        frontTool: 'none',
        topTool: 'none',
        sensors: ALL_SENSORS,
      };
      const code = [
        'y0 = gps.y()',
        'wheels.strafe(-80)',
        'wait(0.6)',
        'wheels.strafe(0)',
        'y1 = gps.y()',
        'wheels.strafe(80)',
        'wait(0.6)',
        'wheels.strafe(0)',
        'y2 = gps.y()',
      ].join('\n');

      const { vm } = runVmScript(cfg, {
        widthM: FIELD_WIDTH_M,
        heightM: FIELD_HEIGHT_M,
        startPose: { position: { x: 1.5, y: 1.8 }, headingRad: 0 },
        infiniteBattery: true,
      }, code);

      expect(vm.status).toBe('completed');
      const vars = vm.getVariables();
      expect(Number(vars.y1)).toBeGreaterThan(Number(vars.y0) + 12);
      expect(Math.abs(Number(vars.y2) - Number(vars.y0))).toBeLessThan(6);
    }

    for (const dt of ['grip', 'omni', 'treads'] as const) {
      const pf = checkPreFlight(parse('wheels.strafe(50)\n'), {
        chassis: 'scout',
        drivetrain: dt,
        frontTool: 'none',
        topTool: 'none',
        sensors: ALL_SENSORS,
      });
      expect(pf.ok).toBe(false);
      expect(pf.errors[0].missingPartId).toBe('mecanum');
    }
  });

  it('stops cleanly using sensor.distance() across all 4 chassis and all 5 front tool options', () => {
    const frontOptions = ['none', ...FRONT_TOOL_IDS] as const;
    for (const chassis of CHASSIS_IDS) {
      for (const frontTool of frontOptions) {
        const cfg: RobotConfig = {
          chassis,
          drivetrain: 'grip',
          frontTool,
          topTool: 'none',
          sensors: ALL_SENSORS,
        };
        const code = [
          'wheels.drive(70)',
          'while sensor.distance() > 45:',
          '    wait(0.05)',
          'wheels.drive(0)',
          'd = sensor.distance()',
        ].join('\n');

        const { world, vm } = runVmScript(cfg, {
          widthM: FIELD_WIDTH_M,
          heightM: FIELD_HEIGHT_M,
          startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
          obstacles: [{ id: 'w', x: 2.3, y: 1.8, widthM: 0.12, heightM: 0.8, kind: 'wall' }],
          infiniteBattery: true,
        }, code);

        expect(vm.status).toBe('completed');
        expect(Number(vm.getVariables().d)).toBeLessThanOrEqual(46);
        expect(world.getTelemetry().collisions).toBe(0);
      }
    }
  });

  it('detects objects cleanly with color.has_object() and color.read() across all 4 chassis and front tools', () => {
    const frontOptions = ['none', ...FRONT_TOOL_IDS] as const;
    for (const chassis of CHASSIS_IDS) {
      for (const frontTool of frontOptions) {
        const cfg: RobotConfig = {
          chassis,
          drivetrain: 'treads',
          frontTool,
          topTool: 'none',
          sensors: ALL_SENSORS,
        };
        const code = [
          'wheels.drive(55)',
          'while not color.has_object():',
          '    wait(0.05)',
          'wheels.drive(0)',
          'c = color.read()',
        ].join('\n');

        const { vm } = runVmScript(cfg, {
          widthM: FIELD_WIDTH_M,
          heightM: FIELD_HEIGHT_M,
          startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
          objects: [{ id: 'c1', kind: 'game_cube', x: 1.5, y: 1.8, radiusM: 0.068, color: 'red' }],
          infiniteBattery: true,
        }, code, 300);

        expect(vm.status, `${chassis}+${frontTool}`).toBe('completed');
        expect(vm.getVariables().c).toBe('red');
      }
    }
  });

  it('tracks floor lines cleanly with line.on_line() and line.offset() across all 4 chassis', () => {
    for (const chassis of CHASSIS_IDS) {
      const cfg: RobotConfig = {
        chassis,
        drivetrain: 'grip',
        frontTool: 'pusher_plow',
        topTool: 'none',
        sensors: ALL_SENSORS,
      };
      const code = [
        'wheels.drive(50)',
        'while line.on_line():',
        '    err = line.offset()',
        '    if err > 0.25:',
        '        wheels.turn(-10)',
        '    elif err < -0.25:',
        '        wheels.turn(10)',
        '    wait(0.05)',
        'wheels.drive(0)',
      ].join('\n');

      const { world, vm } = runVmScript(cfg, {
        widthM: FIELD_WIDTH_M,
        heightM: FIELD_HEIGHT_M,
        startPose: { position: { x: 0.75, y: 1.2 }, headingRad: 0 },
        linePaths: [
          { id: 'l1', kind: 'straight', x: 0.9, y: 1.2, lengthM: 0.6, widthM: 0.05, rotationRad: 0 },
          { id: 'l2', kind: 'straight', x: 1.5, y: 1.2, lengthM: 0.6, widthM: 0.05, rotationRad: 0 },
          { id: 'c1', kind: 'curve90', x: 2.1, y: 1.5, radiusM: 0.6, widthM: 0.05, rotationRad: -Math.PI / 2 },
        ],
        infiniteBattery: true,
      }, code, 600);

      expect(vm.status).toBe('completed');
      expect(world.getRobotSnapshot().x).toBeGreaterThan(2.0);
      expect(world.getRobotSnapshot().y).toBeGreaterThan(1.5);
    }
  });

  it('pushes Heavy Crates with Tank Treads + Pusher Plow while bouncing off on weak builds', () => {
    const heavyCfg: RobotConfig = {
      chassis: 'titan',
      drivetrain: 'treads',
      frontTool: 'pusher_plow',
      topTool: 'none',
      sensors: ALL_SENSORS,
    };
    const weakCfg: RobotConfig = {
      chassis: 'scout',
      drivetrain: 'omni',
      frontTool: 'none',
      topTool: 'none',
      sensors: ALL_SENSORS,
    };
    const arena = {
      widthM: FIELD_WIDTH_M,
      heightM: FIELD_HEIGHT_M,
      startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
      objects: [{ id: 'crate', kind: 'heavy_crate' as const, x: 1.35, y: 1.8, radiusM: 0.145, color: 'yellow' as const }],
      infiniteBattery: true,
    };
    const script = 'wheels.drive(80)\nwait(1.2)\nwheels.drive(0)\n';

    const strongRes = runVmScript(heavyCfg, arena, script);
    expect(strongRes.world.getObjects()[0].x).toBeGreaterThan(1.55);

    const weakRes = runVmScript(weakCfg, arena, script);
    expect(weakRes.world.getObjects()[0].x).toBeCloseTo(1.35, 3);
  });

  it('handles roller_intake alone and roller_intake + catapult_launcher across all chassis, and blocks invalid intake.reverse cleanly', () => {
    for (const chassis of CHASSIS_IDS) {
      const soloCfg: RobotConfig = {
        chassis,
        drivetrain: 'grip',
        frontTool: 'roller_intake',
        topTool: 'none',
        sensors: ALL_SENSORS,
      };
      const soloScript = [
        'intake.on()',
        'wheels.drive(65)',
        'wait(1.0)',
        'wheels.drive(0)',
        'intake.off()',
        'cnt = intake.count()',
        'intake.reverse()',
        'after = intake.count()',
      ].join('\n');
      const soloRes = runVmScript(soloCfg, {
        widthM: FIELD_WIDTH_M,
        heightM: FIELD_HEIGHT_M,
        startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
        objects: [{ id: 'b1', kind: 'ball', x: 1.25, y: 1.8, radiusM: 0.06, color: 'red' }],
        infiniteBattery: true,
      }, soloScript);
      expect(soloRes.vm.status).toBe('completed');
      expect(soloRes.vm.getVariables().cnt).toBe(1);
      expect(soloRes.vm.getVariables().after).toBe(0);

      const catCfg: RobotConfig = {
        ...soloCfg,
        topTool: 'catapult_launcher',
      };
      const reversePreflight = checkPreFlight(parse('intake.reverse()\n'), catCfg);
      expect(reversePreflight.ok).toBe(false);
      expect(reversePreflight.errors[0].missingPartId).toBeUndefined();

      const catScript = [
        'intake.on()',
        'wheels.drive(70)',
        'while gps.x() < 112:',
        '    wait(0.05)',
        'wheels.drive(0)',
        'intake.off()',
        'fired = catapult.launch()',
        'ready = catapult.is_ready()',
      ].join('\n');
      const catRes = runVmScript(catCfg, {
        widthM: FIELD_WIDTH_M,
        heightM: FIELD_HEIGHT_M,
        startPose: { position: { x: 0.75, y: 1.8 }, headingRad: 0 },
        objects: [{ id: 'b1', kind: 'ball', x: 1.12, y: 1.8, radiusM: 0.06, color: 'red' }],
        goalZones: [
          {
            id: 'basket',
            kind: 'catapult_basket',
            x: 2.38,
            y: 1.8,
            widthM: 0.44,
            heightM: 0.44,
            radiusM: 0.22,
            levelRequired: 0,
            color: 'red',
          },
        ],
        infiniteBattery: true,
      }, catScript);
      expect(catRes.vm.status).toBe('completed');
      expect(catRes.vm.getVariables().fired).toBe(true);
      expect(catRes.world.getGoalScores().basket).toBe(1);
    }
  });

  it('handles servo_claw and magnetic_picker (both stationary & drive-on) with linear_slide_lift across all 4 chassis', () => {
    for (const chassis of CHASSIS_IDS) {
      const clawCfg: RobotConfig = {
        chassis,
        drivetrain: 'grip',
        frontTool: 'servo_claw',
        topTool: 'linear_slide_lift',
        sensors: ALL_SENSORS,
      };
      const clawScript = [
        'wheels.drive(60)',
        'while not color.has_object():',
        '    wait(0.05)',
        'wheels.drive(0)',
        'grabbed = claw.grab()',
        'holding = claw.is_holding()',
        'lift.set_level(2)',
        'h = lift.height()',
        'wheels.drive(60)',
        'wait(1.0)',
        'wheels.drive(0)',
        'claw.release()',
      ].join('\n');

      const clawRes = runVmScript(clawCfg, {
        widthM: FIELD_WIDTH_M,
        heightM: FIELD_HEIGHT_M,
        startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
        objects: [{ id: 'gc', kind: 'game_cube', x: 1.35, y: 1.8, radiusM: 0.068, color: 'blue' }],
        goalZones: [
          {
            id: 'g2',
            kind: 'elevated_goal',
            x: 2.05,
            y: 1.8,
            widthM: 0.46,
            heightM: 0.46,
            levelRequired: 2,
            color: 'blue',
          },
        ],
        infiniteBattery: true,
      }, clawScript);

      expect(clawRes.vm.status).toBe('completed');
      expect(clawRes.vm.getVariables().grabbed).toBe(true);
      expect(clawRes.vm.getVariables().holding).toBe(true);
      expect(clawRes.vm.getVariables().h).toBe(30);
      expect(clawRes.world.getGoalScores().g2).toBe(1);

      const magCfg: RobotConfig = {
        ...clawCfg,
        frontTool: 'magnetic_picker',
      };
      // Also verify magnet.down() + magnet.on() BEFORE driving into the metal cube picks it up!
      const magScript = [
        'magnet.down()',
        'magnet.on()',
        'wheels.drive(60)',
        'wait(1.0)',
        'wheels.drive(0)',
        'holding = magnet.is_holding()',
        'magnet.up()',
        'lift.set_level(1)',
        'wheels.drive(60)',
        'wait(0.75)',
        'wheels.drive(0)',
        'magnet.off()',
      ].join('\n');

      const magRes = runVmScript(magCfg, {
        widthM: FIELD_WIDTH_M,
        heightM: FIELD_HEIGHT_M,
        startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
        objects: [{ id: 'mc', kind: 'metal_cube', x: 1.38, y: 1.8, radiusM: 0.068, color: 'blue' }],
        goalZones: [
          {
            id: 'g1',
            kind: 'elevated_goal',
            x: 2.08,
            y: 1.8,
            widthM: 0.46,
            heightM: 0.46,
            levelRequired: 1,
            color: 'blue',
          },
        ],
        infiniteBattery: true,
      }, magScript);

      expect(magRes.vm.status, `magnet drive-on ${chassis}`).toBe('completed');
      expect(magRes.vm.getVariables().holding).toBe(true);
      expect(magRes.world.getGoalScores().g1).toBe(1);
    }
  });

  it('handles loops without wait(), for-range, arithmetic, logic, NaN clamping, and no starterCode auto-solving', () => {
    const cfg: RobotConfig = {
      chassis: 'scout',
      drivetrain: 'treads',
      frontTool: 'pusher_plow',
      topTool: 'none',
      sensors: ALL_SENSORS,
    };
    const script = [
      'total = 0',
      'for i in range(1, 6, 1):',
      '    if i == 3:',
      '        continue',
      '    if i == 5:',
      '        break',
      '    total += i',
      'x = min(10, max(2, abs(-7)))',
      'print("SUM", total, x)',
      'wheels.drive(70)',
      'while gps.x() < 120:',
      '    pass',
      'wheels.drive(0)',
    ].join('\n');

    const res = runVmScript(cfg, {
      widthM: FIELD_WIDTH_M,
      heightM: FIELD_HEIGHT_M,
      startPose: { position: { x: 0.8, y: 1.8 }, headingRad: 0 },
      infiniteBattery: true,
    }, script);

    expect(res.vm.status).toBe('completed');
    expect(res.vm.getVariables().total).toBe(7); // 1 + 2 + 4
    expect(res.vm.getVariables().x).toBe(7);
    expect(res.logs).toEqual(['SUM 7 7']);
    expect(res.world.getRobotSnapshot().x).toBeGreaterThanOrEqual(1.19);

    // Ensure NaN args don't corrupt physics
    res.world.callApi('wheels.drive', [Number.NaN]);
    res.world.callApi('wheels.turn', [Number.POSITIVE_INFINITY]);
    res.world.step(DT);
    expect(Number.isFinite(res.world.getRobotSnapshot().x)).toBe(true);
    expect(Number.isFinite(res.world.getRobotSnapshot().headingRad)).toBe(true);

    // Ensure NO mission's starter code auto-completes the mission without user edits
    for (const mission of MISSION_CATALOG) {
      for (const locale of ['en', 'vi'] as const) {
        const prog = parse(mission.starterCode[locale]);
        expect(checkPreFlight(prog, mission.recommendedConfig).ok).toBe(true);
        const world = new Physics2DWorld(
          mission.recommendedConfig,
          compileFieldToArenaConfig(mission.layout, { infiniteBattery: true })
        );
        const vm = new TickVM(prog, world);
        const tracker = createMissionTracker();
        let t = 0;
        while (vm.status !== 'completed' && vm.status !== 'error' && t < 600) {
          vm.tick(DT);
          world.step(DT);
          evaluateMissionProgress(mission, world, tracker);
          t++;
        }
        world.stopDrive();
        const finalEval = evaluateMissionProgress(mission, world, tracker, { isSettled: true });
        expect(finalEval.allComplete, `${mission.id} starter (${locale}) auto-solved!`).toBe(false);
      }
    }
  });
});
