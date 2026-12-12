import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROBOT_CONFIG,
  checkSourcePreFlight,
  type RobotConfig,
} from '../../src/engine';
import {
  generateStarterCode,
  getCommandGroupsForRobot,
} from '../../src/editor/commandCatalog';
import { formatEngineError } from '../../src/editor/errorFormatter';
import { en, vi } from '../../src/i18n';

describe('Hardware-Grouped Command Catalog & Error Formatter', () => {
  it('adapts command groups dynamically to mounted hardware', () => {
    const baseGroups = getCommandGroupsForRobot(DEFAULT_ROBOT_CONFIG, 'en');
    expect(baseGroups.map((g) => g.partId)).toEqual(['grip', 'core']);
    expect(baseGroups[0].commands.map((c) => c.id)).not.toContain('wheels.strafe');

    const fullConfig: RobotConfig = {
      chassis: 'cargo',
      drivetrain: 'mecanum',
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
      sensors: { distance: true, color: true, lineFollower: true, gps: true },
    };
    const fullGroups = getCommandGroupsForRobot(fullConfig, 'en');
    expect(fullGroups.map((g) => g.partId)).toEqual([
      'mecanum',
      'roller_intake',
      'catapult_launcher',
      'distance',
      'color',
      'lineFollower',
      'gps',
      'core',
    ]);
    expect(fullGroups[0].commands.map((c) => c.id)).toContain('wheels.strafe');
    const coreIds = fullGroups.find((g) => g.partId === 'core')!.commands.map((c) => c.id);
    expect(coreIds).not.toContain('teleop.on_loop');
    expect(coreIds).not.toContain('key.pressed');
    expect(coreIds).not.toContain('key.just_pressed');

    const plowConfig: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      frontTool: 'pusher_plow',
    };
    const plowGroups = getCommandGroupsForRobot(plowConfig, 'en');
    const plowGroup = plowGroups.find((g) => g.partId === 'pusher_plow');
    expect(plowGroup?.passiveNote).toBeTruthy();
    expect(plowGroup?.commands).toHaveLength(0);
  });

  it('prioritizes tool-only starter code without sensor clutter across all mounted tool setups', () => {
    const toolPlusAllSensors: RobotConfig[] = [
      {
        ...DEFAULT_ROBOT_CONFIG,
        frontTool: 'servo_claw',
        topTool: 'none',
        sensors: { distance: true, color: true, lineFollower: true, gps: true },
      },
      {
        ...DEFAULT_ROBOT_CONFIG,
        frontTool: 'roller_intake',
        topTool: 'none',
        sensors: { distance: true, color: true, lineFollower: false, gps: true },
      },
      {
        ...DEFAULT_ROBOT_CONFIG,
        frontTool: 'pusher_plow',
        topTool: 'none',
        sensors: { distance: true, color: false, lineFollower: true, gps: true },
      },
      {
        ...DEFAULT_ROBOT_CONFIG,
        frontTool: 'magnetic_picker',
        topTool: 'linear_slide_lift',
        sensors: { distance: true, color: true, lineFollower: false, gps: true },
      },
    ];

    const clawStarter = generateStarterCode(toolPlusAllSensors[0], 'en');
    expect(clawStarter).toContain('claw.grab()');
    expect(clawStarter).not.toContain('sensor.distance()');
    expect(clawStarter).not.toContain('color.read()');

    const intakeStarter = generateStarterCode(toolPlusAllSensors[1], 'en');
    expect(intakeStarter).toContain('intake.on()');
    expect(intakeStarter).not.toContain('sensor.distance()');

    const plowStarter = generateStarterCode(toolPlusAllSensors[2], 'en');
    expect(plowStarter).toContain('wheels.turn(45)');
    expect(plowStarter).not.toContain('sensor.distance()');

    const magnetLiftStarter = generateStarterCode(toolPlusAllSensors[3], 'en');
    expect(magnetLiftStarter).toContain('magnet.down()');
    expect(magnetLiftStarter).toContain('lift.set_level(2)');
    expect(magnetLiftStarter).not.toContain('sensor.distance()');

    for (const cfg of toolPlusAllSensors) {
      expect(checkSourcePreFlight(generateStarterCode(cfg, 'en'), cfg).ok).toBe(true);
      expect(checkSourcePreFlight(generateStarterCode(cfg, 'vi'), cfg).ok).toBe(true);
    }
  });

  it('generates valid starter code passing Pre-Flight across diverse builds in EN and VI', () => {
    const configs: RobotConfig[] = [
      DEFAULT_ROBOT_CONFIG,
      { ...DEFAULT_ROBOT_CONFIG, drivetrain: 'mecanum' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'roller_intake', topTool: 'catapult_launcher' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'roller_intake', topTool: 'none' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'servo_claw', topTool: 'none' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'servo_claw', topTool: 'linear_slide_lift' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'magnetic_picker', topTool: 'none' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'magnetic_picker', topTool: 'linear_slide_lift' },
      { ...DEFAULT_ROBOT_CONFIG, frontTool: 'pusher_plow', topTool: 'none' },
      { ...DEFAULT_ROBOT_CONFIG, sensors: { distance: true, color: false, lineFollower: false, gps: false } },
      { ...DEFAULT_ROBOT_CONFIG, sensors: { distance: false, color: true, lineFollower: false, gps: false } },
      { ...DEFAULT_ROBOT_CONFIG, sensors: { distance: false, color: false, lineFollower: true, gps: false } },
      { ...DEFAULT_ROBOT_CONFIG, sensors: { distance: false, color: false, lineFollower: false, gps: true } },
    ];

    for (const cfg of configs) {
      for (const locale of ['en', 'vi'] as const) {
        const starter = generateStarterCode(cfg, locale);
        const result = checkSourcePreFlight(starter, cfg);
        expect(result.ok, `Pre-flight failed for ${JSON.stringify(cfg)} (${locale})`).toBe(true);
      }
    }
  });

  it('formats pre-flight missingPart errors with localized part names in EN and VI', () => {
    const msgEn = formatEngineError(
      'errors.preflight.missingPart',
      3,
      { api: 'wheels.strafe', part: 'mecanum' },
      'en'
    );
    const msgVi = formatEngineError(
      'errors.preflight.missingPart',
      3,
      { api: 'wheels.strafe', part: 'mecanum' },
      'vi'
    );

    expect(msgEn).toContain('Mecanum Wheels');
    expect(msgEn).toContain('line 3');
    expect(msgVi).toContain('Bánh Mecanum');
    expect(msgVi).toContain('dòng 3');
  });

  it('maintains EN/VI key parity for nav, sandbox, and editor translations', () => {
    expect(Object.keys(vi.nav)).toEqual(Object.keys(en.nav));
    expect(Object.keys(vi.sandbox)).toEqual(Object.keys(en.sandbox));
    expect(Object.keys(vi.sandbox.controls)).toEqual(Object.keys(en.sandbox.controls));
    expect(Object.keys(vi.sandbox.toolkit.elements)).toEqual(
      Object.keys(en.sandbox.toolkit.elements)
    );
    expect(Object.keys(vi.sandbox.telemetry)).toEqual(Object.keys(en.sandbox.telemetry));
    expect(Object.keys(vi.editor)).toEqual(Object.keys(en.editor));
    expect(Object.keys(vi.editor.commands)).toEqual(Object.keys(en.editor.commands));
  });
});
