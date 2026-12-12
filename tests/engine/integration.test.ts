import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROBOT_CONFIG,
  DEFAULT_TICK_HZ,
  ENGINE_ERROR_KEYS,
  ENGINE_MANIFEST,
  PART_CATALOG,
  Physics2DWorld,
  TickVM,
  checkPreFlight,
  countCodeLines,
  parse,
  transpileToFtcJava,
  type RobotConfig,
} from '../../src/engine';
import { en, vi } from '../../src/i18n';

const ENGINE_SOURCES = import.meta.glob('../../src/engine/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function resolveKey(root: Record<string, unknown>, dotted: string): unknown {
  return dotted.split('.').reduce<unknown>((acc, seg) => {
    if (acc && typeof acc === 'object' && seg in acc) {
      return (acc as Record<string, unknown>)[seg];
    }
    return undefined;
  }, root);
}

describe('Phase 2/3 Integration — end-to-end robotics execution', () => {
  it('runs autonomous ultrasonic obstacle avoidance and generates valid FTC Java', () => {
    const source = `
wheels.drive(80)
while sensor.distance() > 40:
    wait(0.03)
wheels.drive(0)
wheels.turn(90)
`;
    const program = parse(source);
    const config: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      sensors: { ...DEFAULT_ROBOT_CONFIG.sensors, distance: true },
    };
    const preflight = checkPreFlight(program, config);
    expect(preflight.ok).toBe(true);

    const world = new Physics2DWorld(config, {
      widthM: 3.66,
      heightM: 3.66,
      startPose: { position: { x: 0.6, y: 1.8 }, headingRad: 0 },
      obstacles: [{ id: 'pillar', x: 1.8, y: 1.8, widthM: 0.3, heightM: 0.6 }],
    });
    world.setLineCount(countCodeLines(source));

    const vm = new TickVM(program, world);
    const dt = 1 / DEFAULT_TICK_HZ;
    let tickCount = 0;
    while (vm.status !== 'completed' && tickCount < 200) {
      vm.tick(dt);
      world.step(dt);
      tickCount++;
    }

    expect(vm.status).toBe('completed');
    const snap = world.getRobotSnapshot();
    expect(snap.x).toBeGreaterThan(1.0);
    expect(snap.headingRad).toBeCloseTo(Math.PI / 2, 2);
    expect(world.getGhostTrail().length).toBeGreaterThan(3);

    const telemetry = world.getTelemetry();
    expect(telemetry.lineCount).toBe(5);
    expect(telemetry.collisions).toBe(0);
    expect(telemetry.batteryUsedPct).toBeGreaterThan(0);

    const java = transpileToFtcJava(program, config, { className: 'AvoidPillarAuto' });
    expect(java).toContain('@Autonomous');
    expect(java).toContain('AvoidPillarAuto extends LinearOpMode');
    expect(java).toContain('distanceSensor.getDistance(DistanceUnit.CM)');
  });

  it('runs TeleOp loop reacting to keyboard input and claw grab on an energy core', () => {
    const source = `
def on_loop():
    if key.pressed("W"):
        wheels.drive(100)
    else:
        wheels.drive(0)
    if key.just_pressed("SPACE"):
        claw.grab()
`;
    const program = parse(source);
    const config: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'servo_claw',
    };
    expect(checkPreFlight(program, config).ok).toBe(true);

    const world = new Physics2DWorld(config, {
      widthM: 3.66,
      heightM: 3.66,
      startPose: { position: { x: 1.0, y: 1.0 }, headingRad: 0 },
      objects: [{ id: 'core', kind: 'energy_core', x: 1.5, y: 1.0, radiusM: 0.08, color: 'yellow' }],
    });

    const vm = new TickVM(program, world);
    const dt = 1 / DEFAULT_TICK_HZ;

    world.setKeyState('W', true);
    for (let i = 0; i < 12; i++) {
      vm.tick(dt);
      world.step(dt);
    }
    world.setKeyState('W', false);
    world.setKeyState('SPACE', true);
    vm.tick(dt);
    world.step(dt);

    expect(world.getRobotSnapshot().heldObjectId).toBe('core');
    expect(vm.status).toBe('running');

    const java = transpileToFtcJava(program, config);
    expect(java).toContain('@TeleOp');
    expect(java).toContain('grabClaw()');
  });
});

describe('Architecture & i18n Guarantees', () => {
  it('keeps src/engine/ 100% pure TypeScript with zero React, DOM, or Three.js dependencies', () => {
    expect(ENGINE_MANIFEST.pureTypeScript).toBe(true);
    const entries = Object.entries(ENGINE_SOURCES);
    expect(entries.length).toBeGreaterThanOrEqual(8);

    const forbidden = [
      /from\s+['"]react['"]/,
      /from\s+['"]react-dom['"]/,
      /from\s+['"]three['"]/,
      /from\s+['"]@react-three\//,
      /\bwindow\b/,
      /\bdocument\b/,
    ];

    for (const [filePath, content] of entries) {
      for (const pattern of forbidden) {
        expect(content, `${filePath} matched ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('provides non-empty EN and VI translations for every engine error key and all 18 part nameKeys', () => {
    for (const errorKey of ENGINE_ERROR_KEYS) {
      const enVal = resolveKey(en.engine as unknown as Record<string, unknown>, errorKey);
      const viVal = resolveKey(vi.engine as unknown as Record<string, unknown>, errorKey);
      expect(typeof enVal, `Missing en.engine.${errorKey}`).toBe('string');
      expect(typeof viVal, `Missing vi.engine.${errorKey}`).toBe('string');
      expect((enVal as string).length).toBeGreaterThan(0);
      expect((viVal as string).length).toBeGreaterThan(0);
    }

    expect(Object.keys(PART_CATALOG)).toHaveLength(18);
    for (const part of Object.values(PART_CATALOG)) {
      const enVal = resolveKey(en.engine as unknown as Record<string, unknown>, part.nameKey);
      const viVal = resolveKey(vi.engine as unknown as Record<string, unknown>, part.nameKey);
      expect(typeof enVal, `Missing en.engine.${part.nameKey}`).toBe('string');
      expect(typeof viVal, `Missing vi.engine.${part.nameKey}`).toBe('string');
      expect((enVal as string).length).toBeGreaterThan(0);
      expect((viVal as string).length).toBeGreaterThan(0);
    }
  });
});
