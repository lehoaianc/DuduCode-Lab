import { beforeEach, describe, expect, it } from 'vitest';
import { compileFieldToArenaConfig } from '../../src/arena/fieldTypes';
import {
  DEFAULT_ROBOT_CONFIG,
  DEFAULT_TICK_HZ,
  Physics2DWorld,
  TickVM,
  checkPreFlight,
  parse,
} from '../../src/engine';
import {
  buildMissionRecommendedConfig,
  createMissionTracker,
  evaluateHardwareReadiness,
  evaluateMissionProgress,
  getMissionById,
} from '../../src/missions';
import { useMissionStore } from '../../src/store/missionStore';

const DT = 1 / DEFAULT_TICK_HZ;

function solveMission(missionId: string, source: string, maxTicks = 1200) {
  const mission = getMissionById(missionId);
  const program = parse(source);
  const preflight = checkPreFlight(program, mission.recommendedConfig);
  expect(preflight.ok).toBe(true);

  const world = new Physics2DWorld(
    mission.recommendedConfig,
    compileFieldToArenaConfig(mission.layout, { infiniteBattery: true })
  );
  const logs: string[] = [];
  world.setPrintHandler((txt) => logs.push(txt));
  const vm = new TickVM(program, world);
  const tracker = createMissionTracker();

  let ticks = 0;
  while (vm.status !== 'completed' && vm.status !== 'error' && ticks < maxTicks) {
    vm.tick(DT);
    world.step(DT);
    evaluateMissionProgress(mission, world, tracker);
    ticks++;
  }

  world.stopDrive();
  let settleTicks = 0;
  while (world.hasActiveSettleWork() && settleTicks < 120) {
    world.step(DT);
    evaluateMissionProgress(mission, world, tracker);
    settleTicks++;
  }

  const evaluation = evaluateMissionProgress(mission, world, tracker, { isSettled: true });
  return { mission, world, vm, evaluation, ticks, settleTicks, logs };
}

describe('Mission Solvability — All 10 Missions Solved via Real VM & Physics', () => {
  it('solves M01 First Auto Drive', () => {
    const code = `
wheels.drive(80)
wait(1.6)
wheels.drive(0)
wheels.turn(90)
wheels.drive(80)
wait(1.4)
wheels.drive(0)
`;
    const { vm, evaluation } = solveMission('m01', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M02 Wall Sense & Turn', () => {
    const code = `
wheels.drive(75)
while sensor.distance() > 58:
    wait(0.05)
wheels.drive(0)
wheels.turn(90)
wheels.drive(75)
wait(1.15)
wheels.drive(0)
`;
    const { vm, evaluation } = solveMission('m02', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M03 Line Track Run', () => {
    const code = `
wheels.drive(50)
while line.on_line():
    err = line.offset()
    if err > 0.2:
        wheels.turn(-10)
    elif err < -0.2:
        wheels.turn(10)
    wait(0.05)
wheels.drive(55)
wait(0.35)
wheels.drive(0)
`;
    const { vm, evaluation } = solveMission('m03', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M04 Heavy Freight Push', () => {
    const code = `
wheels.turn(90)
wheels.drive(70)
wait(0.85)
wheels.drive(0)
wheels.turn(-90)
wheels.drive(85)
wait(2.4)
wheels.drive(0)
wheels.drive(-80)
wait(2.2)
wheels.drive(0)
wheels.turn(-90)
wheels.drive(75)
wait(1.7)
wheels.drive(0)
wheels.turn(90)
wheels.drive(85)
wait(2.4)
wheels.drive(0)
`;
    const { vm, evaluation } = solveMission('m04', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M05 Mecanum Magnet Bay', () => {
    const code = `
# Cube 1 at (1.55, 2.50)
wheels.strafe(-80)
wait(0.85)
wheels.strafe(0)
wheels.drive(70)
wait(0.62)
wheels.drive(0)
magnet.down()
magnet.on()
magnet.up()
wheels.strafe(80)
wait(0.85)
wheels.strafe(0)
wheels.drive(75)
wait(1.25)
wheels.drive(0)
magnet.off()
wheels.drive(-75)
wait(1.3)
wheels.drive(0)

# Cube 2 at (1.55, 1.10)
wheels.strafe(80)
wait(0.85)
wheels.strafe(0)
wheels.drive(70)
wait(0.7)
wheels.drive(0)
magnet.down()
magnet.on()
magnet.up()
wheels.strafe(-80)
wait(0.85)
wheels.strafe(0)
wheels.drive(75)
wait(1.25)
wheels.drive(0)
magnet.off()
`;
    const { vm, evaluation } = solveMission('m05', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M06 Intake & High Launch and keeps supporting Heavy Crate stable', () => {
    const m06 = getMissionById('m06');
    const initialWorld = new Physics2DWorld(
      m06.recommendedConfig,
      compileFieldToArenaConfig(m06.layout, { infiniteBattery: true })
    );
    expect(initialWorld.getGoalScores()['m06_basket_top']).toBe(0);

    const code = `
intake.on()
wheels.drive(75)
wait(0.85)
wheels.drive(0)
intake.off()
catapult.launch()
`;
    const { world, vm, evaluation } = solveMission('m06', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);

    const crate = world.getObjects().find((o) => o.id === 'm06_crate_base')!;
    expect(crate.x).toBeCloseTo(2.45, 2);
    expect(crate.y).toBeCloseTo(1.8, 2);

    const balls = world.getObjects().filter((o) => o.kind === 'ball');
    expect(balls).toHaveLength(2);
    for (const ball of balls) {
      expect(ball.containedBasketId).toBe('m06_basket_top');
      expect(ball.baseY).toBeCloseTo(0.19 + 0.024, 3);
    }
  });

  it('solves M07 Claw & Sky Lift including stacked L2 high goal on Heavy Crate', () => {
    const code = `
# Top lane: Yellow Cube (1.48, 2.50) -> L1 Goal (2.55, 2.50)
wheels.turn(90)
wheels.drive(75)
wait(0.75)
wheels.drive(0)
wheels.turn(-90)
wheels.drive(65)
wait(0.45)
wheels.drive(0)
claw.grab()
lift.set_level(1)
wheels.drive(65)
wait(1.15)
wheels.drive(0)
claw.release()
wheels.drive(-70)
wait(1.4)
wheels.drive(0)
lift.set_level(0)

# Bottom lane: Blue Cube (1.48, 1.10) -> Stacked Goal (2.55, 1.10)
wheels.turn(-90)
wheels.drive(75)
wait(1.58)
wheels.drive(0)
wheels.turn(90)
wheels.drive(65)
wait(0.45)
wheels.drive(0)
claw.grab()
lift.set_level(2)
wheels.drive(65)
wait(1.15)
wheels.drive(0)
claw.release()
`;
    const { world, vm, evaluation } = solveMission('m07', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);

    const crate = world.getObjects().find((o) => o.id === 'm07_crate_base')!;
    expect(crate.x).toBeCloseTo(2.55, 2);
    expect(crate.y).toBeCloseTo(1.1, 2);

    const blueCube = world.getObjects().find((o) => o.id === 'm07_cube_blue')!;
    expect(blueCube.scoredGoalId).toBe('m07_goal_sky');
    expect(blueCube.baseY).toBeCloseTo(0.19 + 0.18, 3);
  });

  it('solves M08 GPS Waypoint Patrol', () => {
    const code = `
wheels.drive(85)
while gps.x() < 270:
    wait(0.05)
wheels.drive(0)
wheels.turn(90)
wheels.drive(85)
while gps.y() < 270:
    wait(0.05)
wheels.drive(0)
wheels.turn(90)
wheels.drive(85)
while gps.x() > 90:
    wait(0.05)
wheels.drive(0)
`;
    const { vm, evaluation } = solveMission('m08', code);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M09 Smart Color Sorter using color.read() branching', () => {
    const code = `
# Start at (0.75, 1.80) facing East. Top balls at y=2.75 (x=1.35 Red, 2.05 Blue, 2.75 Yellow).
# Bottom pads at y=0.85 (x=1.35 Yellow, 2.05 Red, 2.75 Blue).
# Facing North (+90): strafe(+80) moves East (+X), strafe(-80) moves West (-X)!

# 1. Drive East to x=1.35, turn North (+90), scan & intake Ball 1 (Red)
wheels.drive(70)
wait(0.85)
wheels.drive(0)
wheels.turn(90)
wheels.drive(50)
while not color.has_object():
    wait(0.05)
wheels.drive(0)
c1 = color.read()
intake.on()
wheels.drive(60)
wait(0.6)
wheels.drive(0)
intake.off()
wheels.drive(-70)
wait(0.95)
wheels.drive(0)
if c1 == "red":
    wheels.strafe(80)
    wait(0.85)
    wheels.strafe(0)
elif c1 == "blue":
    wheels.strafe(80)
    wait(1.7)
    wheels.strafe(0)
wheels.turn(180)
wheels.drive(65)
wait(0.65)
wheels.drive(0)
intake.reverse()
wheels.drive(-70)
wait(0.65)
wheels.drive(0)
wheels.turn(180)

# 2. Ball 2 is at x=2.05 (currently aligned at x=2.05)
wheels.drive(50)
while not color.has_object():
    wait(0.05)
wheels.drive(0)
c2 = color.read()
intake.on()
wheels.drive(60)
wait(0.6)
wheels.drive(0)
intake.off()
wheels.drive(-70)
wait(0.95)
wheels.drive(0)
if c2 == "blue":
    wheels.strafe(80)
    wait(0.85)
    wheels.strafe(0)
elif c2 == "yellow":
    wheels.strafe(-80)
    wait(0.85)
    wheels.strafe(0)
wheels.turn(180)
wheels.drive(65)
wait(0.65)
wheels.drive(0)
intake.reverse()
wheels.drive(-70)
wait(0.65)
wheels.drive(0)
wheels.turn(180)

# 3. Ball 3 is at x=2.75 (currently aligned at x=2.75)
wheels.drive(50)
while not color.has_object():
    wait(0.05)
wheels.drive(0)
c3 = color.read()
intake.on()
wheels.drive(60)
wait(0.6)
wheels.drive(0)
intake.off()
wheels.drive(-70)
wait(0.95)
wheels.drive(0)
if c3 == "yellow":
    wheels.strafe(-80)
    wait(1.7)
    wheels.strafe(0)
elif c3 == "red":
    wheels.strafe(-80)
    wait(0.85)
    wheels.strafe(0)
wheels.turn(180)
wheels.drive(65)
wait(0.65)
wheels.drive(0)
intake.reverse()
`;
    const { vm, evaluation } = solveMission('m09', code, 2200);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });

  it('solves M10 Grand Robotics Finale', () => {
    const code = `
# 1. Strafe to top lane (y = 255), sense & grab Red Cube, clear center wall, score on Red L1 Goal (290, 95)
wheels.strafe(-80)
while gps.y() < 248:
    wait(0.05)
wheels.strafe(0)
wheels.drive(60)
while not color.has_object():
    wait(0.05)
wheels.drive(0)
c1 = color.read()
claw.grab()
if c1 == "red":
    lift.set_level(1)
else:
    lift.set_level(2)
wheels.drive(75)
while gps.x() < 232:
    wait(0.05)
wheels.drive(0)
wheels.strafe(80)
while gps.y() > 102:
    wait(0.05)
wheels.strafe(0)
wheels.drive(65)
while gps.x() < 248:
    wait(0.05)
wheels.drive(0)
claw.release()

# Return back past center wall along top lane (y = 255) to avoid wall & Blue Cube, then drop to y = 105
wheels.drive(-65)
while gps.x() > 235:
    wait(0.05)
wheels.drive(0)
wheels.strafe(-80)
while gps.y() < 248:
    wait(0.05)
wheels.strafe(0)
wheels.drive(-75)
while gps.x() > 95:
    wait(0.05)
wheels.drive(0)
lift.set_level(0)
wheels.strafe(80)
while gps.y() > 113:
    wait(0.05)
wheels.strafe(0)

# 2. Grab Blue Cube, clear center wall, score on Blue L2 Goal (290, 265)
wheels.drive(60)
while not color.has_object():
    wait(0.05)
wheels.drive(0)
c2 = color.read()
claw.grab()
if c2 == "blue":
    lift.set_level(2)
else:
    lift.set_level(1)
wheels.drive(75)
while gps.x() < 232:
    wait(0.05)
wheels.drive(0)
wheels.strafe(-80)
while gps.y() < 258:
    wait(0.05)
wheels.strafe(0)
wheels.drive(65)
while gps.x() < 248:
    wait(0.05)
wheels.drive(0)
claw.release()

# 3. Park on center Yellow Pad (290, 180)
wheels.drive(-70)
while gps.x() > 240:
    wait(0.05)
wheels.drive(0)
wheels.strafe(80)
while gps.y() > 186:
    wait(0.05)
wheels.strafe(0)
wheels.drive(70)
while gps.x() < 285:
    wait(0.05)
wheels.drive(0)
`;
    const { vm, evaluation } = solveMission('m10', code, 2500);
    expect(vm.status).toBe('completed');
    expect(evaluation.allComplete).toBe(true);
  });
});

describe('Mission Hardware Readiness & Store Persistence', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.clear();
    }
  });

  it('detects missing hardware accurately and builds compatible recommended config', () => {
    const m06 = getMissionById('m06');
    const missing = evaluateHardwareReadiness(DEFAULT_ROBOT_CONFIG, m06);
    expect(missing.ready).toBe(false);
    expect(missing.missingPartIds).toContain('roller_intake');
    expect(missing.missingPartIds).toContain('catapult_launcher');

    const equipped = buildMissionRecommendedConfig(DEFAULT_ROBOT_CONFIG, m06);
    expect(evaluateHardwareReadiness(equipped, m06).ready).toBe(true);
  });

  it('isolates code per mission, defaults empty until Starter Code is requested, and tracks completion', () => {
    const store = useMissionStore.getState();
    store.selectMission('m08');
    expect(useMissionStore.getState().activeMissionId).toBe('m08');

    // Empty by default until user writes code or clicks Starter Code
    expect(useMissionStore.getState().missionCodes.m01).toBeUndefined();
    expect(useMissionStore.getState().missionCodes.m08).toBeUndefined();

    store.loadStarterCode('m01', 'en');
    expect(useMissionStore.getState().missionCodes.m01).toContain('wheels.drive');

    store.setMissionCode('m08', 'wheels.drive(50)');
    expect(useMissionStore.getState().missionCodes.m08).toBe('wheels.drive(50)');

    store.markMissionCompleted('m08');
    expect(useMissionStore.getState().completedMissionIds).toContain('m08');
  });
});
