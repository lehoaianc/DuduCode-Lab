import { describe, expect, it } from 'vitest';
import { parse } from '../../src/engine/interpreter';
import { checkPreFlight, checkSourcePreFlight } from '../../src/engine/preFlightChecker';
import type { RobotConfig } from '../../src/engine/robotCatalog';

const baseConfig: RobotConfig = {
  chassis: 'uchannel',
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

describe('preFlightChecker — hardware mismatch detection', () => {
  it('flags wheels.strafe() on grip and allows it on mecanum', () => {
    const strafeRes = checkPreFlight(parse('wheels.drive(50)\nwheels.strafe(40)\n'), baseConfig);
    expect(strafeRes.ok).toBe(false);
    expect(strafeRes.errors[0]).toMatchObject({
      key: 'errors.preflight.missingPart',
      line: 2,
      api: 'wheels.strafe',
      missingPartId: 'mecanum',
      candidatePartIds: ['mecanum'],
    });

    const mecanumOk = checkPreFlight(parse('wheels.drive(50)\nwheels.strafe(40)\n'), {
      ...baseConfig,
      drivetrain: 'mecanum',
    });
    expect(mecanumOk.ok).toBe(true);
  });

  it('validates all 2-slot manipulators and catapult.launch() / lift arity', () => {
    const catapultProg = parse('intake.on()\nready = catapult.is_ready()\nlaunched = catapult.launch()\n');
    const missingCatapult = checkPreFlight(catapultProg, {
      ...baseConfig,
      frontTool: 'roller_intake',
      topTool: 'none',
    });
    expect(missingCatapult.ok).toBe(false);
    expect(missingCatapult.errors.map((e) => e.api)).toEqual([
      'catapult.is_ready',
      'catapult.launch',
    ]);

    const catapultOk = checkPreFlight(catapultProg, {
      ...baseConfig,
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    });
    expect(catapultOk.ok).toBe(true);

    const liftOk = checkPreFlight(
      parse('claw.grab()\nlift.set_level(2)\nh = lift.height()\n'),
      { ...baseConfig, frontTool: 'servo_claw', topTool: 'linear_slide_lift' }
    );
    expect(liftOk.ok).toBe(true);

    const magnetOk = checkPreFlight(
      parse('magnet.down()\nheld = magnet.on()\nmagnet.up()\nmagnet.off()\n'),
      { ...baseConfig, frontTool: 'magnetic_picker', topTool: 'none' }
    );
    expect(magnetOk.ok).toBe(true);

    const magnetMissing = checkPreFlight(parse('magnet.down()\nmagnet.up()\n'), baseConfig);
    expect(magnetMissing.ok).toBe(false);
    expect(magnetMissing.errors.map((e) => e.api)).toEqual(['magnet.down', 'magnet.up']);
  });

  it('flags incompatible manipulator pairings directly', () => {
    const res = checkPreFlight(parse('wheels.drive(20)\n'), {
      ...baseConfig,
      frontTool: 'pusher_plow',
      topTool: 'catapult_launcher',
    });
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatchObject({
      key: 'errors.preflight.incompatiblePairing',
    });
  });

  it('supports multi-sensor combinations independently on any chassis', () => {
    const src =
      'd = sensor.distance()\nc = color.read()\nb = color.has_object()\nl = line.on_line()\no = line.offset()\nx = gps.x()\ny = gps.y()\na = gps.angle()\n';

    const missing = checkPreFlight(parse(src), baseConfig);
    expect(missing.ok).toBe(false);
    expect(missing.errors.map((e) => e.missingPartId)).toEqual([
      'color',
      'color',
      'lineFollower',
      'lineFollower',
      'gps',
      'gps',
      'gps',
    ]);

    const allOk = checkPreFlight(parse(src), {
      ...baseConfig,
      chassis: 'scout',
      sensors: { distance: true, color: true, lineFollower: true, gps: true },
    });
    expect(allOk.ok).toBe(true);
  });
});

describe('preFlightChecker — AST traversal, arguments, and syntax integration', () => {
  it('inspects nested blocks and always allows system APIs', () => {
    const res = checkPreFlight(
      parse(
        'def on_loop():\n    if mission.active() and key.pressed("W") and not key.just_pressed("SPACE"):\n        wheels.drive(50)\n'
      ),
      {
        ...baseConfig,
        frontTool: 'none',
        topTool: 'none',
        sensors: { distance: false, color: false, lineFollower: false, gps: false },
      }
    );
    expect(res.ok).toBe(true);
    expect(res.usedApis).toEqual(['mission.active', 'key.pressed', 'key.just_pressed', 'wheels.drive']);
  });

  it('flags wrong argument counts, wrong literal argument types, and unknown APIs/functions', () => {
    const res = checkPreFlight(
      parse(`
wheels.drive()
wheels.drive("fast")
key.pressed(1)
wheels.fly(10)
magic(5)
`),
      baseConfig
    );
    expect(res.ok).toBe(false);
    expect(res.errors.map((e) => e.key)).toEqual([
      'errors.preflight.wrongArgCount',
      'errors.preflight.wrongArgType',
      'errors.preflight.wrongArgType',
      'errors.preflight.unknownApi',
      'errors.preflight.unknownFunction',
    ]);
  });

  it('surfaces syntax errors cleanly via checkSourcePreFlight', () => {
    const res = checkSourcePreFlight('if True\n    wheels.drive(10)\n', baseConfig);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toMatchObject({
      key: 'errors.syntax.unexpectedToken',
      line: 1,
    });
    expect(res.usedApis).toEqual([]);
  });

  it('deduplicates diagnostics inside def on_loop() without double-reporting lines', () => {
    const res = checkSourcePreFlight(
      'def on_loop():\n    wheels.strafe(50)\n    magnet.down()\n',
      baseConfig
    );
    expect(res.ok).toBe(false);
    expect(res.errors).toHaveLength(2);
    expect(res.errors.map((e) => [e.line, e.api])).toEqual([
      [2, 'wheels.strafe'],
      [3, 'magnet.down'],
    ]);
  });
});
