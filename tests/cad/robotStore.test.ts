import { beforeEach, describe, expect, it } from 'vitest';
import {
  CHASSIS_ANCHORS,
  PART_PREVIEW_TRANSFORMS,
  computeColorSensorMount,
  computeDistanceSensorMount,
  computeGpsPos,
  computeLineFollowerPos,
  getCatapultProfile,
  getLiftCarriageMount,
} from '../../src/cad';
import {
  CHASSIS_IDS,
  DEFAULT_ROBOT_CONFIG,
  FRONT_TOOL_IDS,
  PART_CATALOG,
  TOP_TOOL_IDS,
  type PartId,
} from '../../src/engine';
import { DEFAULT_LOCALE, en, vi } from '../../src/i18n';
import { SLOT_COLORS, useRobotStore } from '../../src/store/robotStore';
import { computeRobotStats } from '../../src/engine/robotCatalog';
import { useStudioStore } from '../../src/store/studioStore';

describe('18-Part Robot Blueprint Store & CAD Architecture', () => {
  beforeEach(() => {
    useStudioStore.setState({
      locale: DEFAULT_LOCALE,
      soundEnabled: true,
      visualFirstMode: false,
      activeWorkspace: 'cad',
      visualCueSeq: 0,
      visualCueColor: '#7C3AED',
    });
    useRobotStore.setState({
      config: {
        ...DEFAULT_ROBOT_CONFIG,
        sensors: { ...DEFAULT_ROBOT_CONFIG.sensors },
      },
      stats: computeRobotStats(DEFAULT_ROBOT_CONFIG),
      slotVersions: { chassis: 0, drivetrain: 0, manipulator: 0, sensor: 0 },
      lastSnapEvent: null,
      pairingNotice: null,
    });
  });

  it('initializes directly in the bare starter build (identical to Reset Build)', () => {
    const state = useRobotStore.getState();
    expect(state.config).toEqual({
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    });
    expect(state.stats.holonomic).toBe(false);
    expect(state.stats.cargoCapacity).toBe(0);
    expect(state.stats.unlockedAPIs).toEqual(['wheels.drive', 'wheels.turn']);
  });

  it('unlocks wheels.strafe() when Mecanum Wheels are mounted', () => {
    useRobotStore.getState().setDrivetrain('mecanum');
    const state = useRobotStore.getState();

    expect(state.config.drivetrain).toBe('mecanum');
    expect(state.stats.holonomic).toBe(true);
    expect(state.stats.unlockedAPIs).toContain('wheels.strafe');
    expect(state.slotVersions.drivetrain).toBe(1);
    expect(state.lastSnapEvent).toMatchObject({
      slot: 'drivetrain',
      color: SLOT_COLORS.drivetrain,
      partId: 'mecanum',
    });
  });

  it('enforces 2-slot manipulator pairing, auto-pairing, and Pusher Plow locking', () => {
    const store = useRobotStore.getState();

    store.setTopTool('catapult_launcher');
    let state = useRobotStore.getState();
    expect(state.config.frontTool).toBe('roller_intake');
    expect(state.config.topTool).toBe('catapult_launcher');
    expect(state.pairingNotice).toMatchObject({
      kind: 'auto_paired',
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
    });
    expect(state.stats.unlockedAPIs).toContain('catapult.launch');

    store.setTopTool('linear_slide_lift');
    state = useRobotStore.getState();
    expect(state.config.frontTool).toBe('servo_claw');
    expect(state.config.topTool).toBe('linear_slide_lift');
    expect(state.pairingNotice).toMatchObject({
      kind: 'auto_paired',
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
    });

    store.setFrontTool('magnetic_picker');
    state = useRobotStore.getState();
    expect(state.config.frontTool).toBe('magnetic_picker');
    expect(state.config.topTool).toBe('linear_slide_lift');
    expect(state.pairingNotice).toBeNull();

    store.setFrontTool('pusher_plow');
    state = useRobotStore.getState();
    expect(state.config.frontTool).toBe('pusher_plow');
    expect(state.config.topTool).toBe('none');
    expect(state.pairingNotice).toMatchObject({
      kind: 'cleared_top',
      frontTool: 'pusher_plow',
      topTool: 'linear_slide_lift',
    });

    store.setTopTool('catapult_launcher');
    state = useRobotStore.getState();
    expect(state.config.frontTool).toBe('roller_intake');
    expect(state.config.topTool).toBe('catapult_launcher');
    expect(state.pairingNotice?.kind).toBe('auto_paired');
  });

  it('supports free multi-sensor toggling on every chassis', () => {
    const store = useRobotStore.getState();
    store.setChassis('scout');
    store.toggleSensor('distance');
    store.toggleSensor('color');
    store.toggleSensor('lineFollower');
    store.toggleSensor('gps');

    const state = useRobotStore.getState();
    expect(state.config.sensors).toEqual({
      distance: true,
      color: true,
      lineFollower: true,
      gps: true,
    });
    expect(state.stats.unlockedAPIs).toEqual(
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

    store.toggleSensor('distance');
    expect(useRobotStore.getState().config.sensors.distance).toBe(false);
  });

  it('resets build cleanly to bare default chassis + drivetrain with no tools or sensors', () => {
    const store = useRobotStore.getState();
    store.setChassis('titan');
    store.setDrivetrain('treads');
    store.setFrontTool('pusher_plow');
    store.toggleSensor('gps');

    store.resetBuild();
    const state = useRobotStore.getState();
    expect(state.config).toEqual(DEFAULT_ROBOT_CONFIG);
    expect(state.config).toEqual({
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: false, color: false, lineFollower: false, gps: false },
    });
    expect(state.stats.unlockedAPIs).toEqual(['wheels.drive', 'wheels.turn']);
    expect(state.pairingNotice).toBeNull();
    expect(state.lastSnapEvent).toMatchObject({ slot: 'all', partId: null });
  });

  it('emits visual pulse cues on part swaps even when sound is disabled', () => {
    useStudioStore.setState({ soundEnabled: false, visualFirstMode: false, visualCueSeq: 0 });
    useRobotStore.getState().toggleSensor('gps');

    const studio = useStudioStore.getState();
    expect(studio.visualCueSeq).toBe(1);
    expect(studio.visualCueColor).toBe(SLOT_COLORS.sensor);
  });

  it('maintains EN/VI key parity across all 18 part cards and removes legacy bottom stat keys', () => {
    expect(Object.keys(vi.cad)).toEqual(Object.keys(en.cad));
    expect(Object.keys(vi.cad.slots)).toEqual(Object.keys(en.cad.slots));
    expect(Object.keys(vi.cad.camera)).toEqual(Object.keys(en.cad.camera));
    expect(Object.keys(vi.cad.summary)).toEqual(Object.keys(en.cad.summary));

    for (const removedKey of [
      'battery',
      'batteryTiers',
      'speed',
      'strength',
      'speedTiers',
      'strengthTiers',
      'toolLabel',
      'sensorLabel',
      'toolModes',
      'sensorModes',
    ]) {
      expect(removedKey in en.cad.summary).toBe(false);
      expect(removedKey in vi.cad.summary).toBe(false);
    }

    expect(en.cad.partCards.uchannel.typeLabel).not.toContain('FTC');
    expect(en.cad.partCards.uchannel.subtitle).not.toContain('FTC');
    expect(vi.cad.partCards.uchannel.typeLabel).not.toContain('FTC');
    expect(vi.cad.partCards.uchannel.subtitle).not.toContain('FTC');

    const allPartIds = Object.keys(PART_CATALOG) as PartId[];
    expect(allPartIds).toHaveLength(18);
    expect(Object.keys(en.cad.partCards).sort()).toEqual([...allPartIds].sort());
    expect(Object.keys(vi.cad.partCards).sort()).toEqual([...allPartIds].sort());

    const jargonPattern = /\b(RPM|N·m|Hz|I2C|mm|Ø)\b/i;
    for (const partId of allPartIds) {
      const enCard = en.cad.partCards[partId];
      const viCard = vi.cad.partCards[partId];
      expect(enCard.subtitle.trim().length).toBeGreaterThan(0);
      expect(viCard.subtitle.trim().length).toBeGreaterThan(0);
      expect(enCard.pro.trim().length).toBeGreaterThan(0);
      expect(enCard.con.trim().length).toBeGreaterThan(0);
      expect(viCard.pro.trim().length).toBeGreaterThan(0);
      expect(viCard.con.trim().length).toBeGreaterThan(0);
      for (const text of [
        enCard.subtitle,
        enCard.pro,
        enCard.con,
        viCard.subtitle,
        viCard.pro,
        viCard.con,
      ]) {
        expect(text).not.toMatch(jargonPattern);
      }
    }
  });

  it('provides 3D thumbnail transforms for all 18 parts and non-clipping mount anchors', () => {
    expect(en.cad.partCards.uchannel.typeLabel).not.toContain('FTC');
    expect(en.cad.partCards.uchannel.subtitle).not.toContain('FTC');
    expect(vi.cad.partCards.uchannel.typeLabel).not.toContain('FTC');
    expect(vi.cad.partCards.uchannel.subtitle).not.toContain('FTC');

    const allPartIds = Object.keys(PART_CATALOG) as PartId[];
    expect(Object.keys(PART_PREVIEW_TRANSFORMS).sort()).toEqual([...allPartIds].sort());
    for (const partId of allPartIds) {
      expect(PART_PREVIEW_TRANSFORMS[partId].scale).toBeGreaterThan(0);
    }

    for (const chassisId of CHASSIS_IDS) {
      const anchors = CHASSIS_ANCHORS[chassisId];
      expect(anchors.wheelX).toBeGreaterThan(anchors.bodyW / 2);

      const linePos = computeLineFollowerPos(anchors);
      expect(linePos[1]).toBeGreaterThan(0.03);
      expect(linePos[1]).toBeLessThan(anchors.chassisY - anchors.bodyH * 0.4);

      const gpsPos = computeGpsPos(anchors);
      expect(gpsPos[0]).toBeGreaterThan(0.3);
      expect(gpsPos[2]).toBeLessThan(0);

      const catapultGpsPos = computeGpsPos(anchors, 'catapult_launcher');
      expect(catapultGpsPos[0]).toBeGreaterThan(anchors.bodyW / 2);

      const liftCarriage = getLiftCarriageMount(anchors);
      expect(liftCarriage[1]).toBeGreaterThan(0.12);
      expect(liftCarriage[1]).toBeLessThan(0.3);
      expect(liftCarriage[2]).toBeGreaterThan(anchors.frontZ);

      const catapult = getCatapultProfile(anchors);
      const inclineDeg = (catapult.rampAngleRad * 180) / Math.PI;
      const rearDeclineDeg = (catapult.rearDeclineAngleRad * 180) / Math.PI;
      expect(catapult.transferStations).toHaveLength(3);
      expect(inclineDeg).toBeGreaterThanOrEqual(25);
      expect(inclineDeg).toBeLessThanOrEqual(33);
      expect(rearDeclineDeg).toBeGreaterThanOrEqual(20);
      expect(rearDeclineDeg).toBeLessThanOrEqual(30);
      expect(catapult.rollerGap).toBeGreaterThanOrEqual(0.17);
      expect(catapult.scoopZ).toBeLessThan(-anchors.bodyL / 2);

      for (const rollerCenter of [catapult.row1Pos, ...catapult.transferStations]) {
        const dist = Math.hypot(
          catapult.colorSensorPos[1] - rollerCenter[1],
          catapult.colorSensorPos[2] - rollerCenter[2]
        );
        expect(dist).toBeGreaterThanOrEqual(0.22);
      }

      const catapultDist = computeDistanceSensorMount(anchors, 'roller_intake', 'catapult_launcher');
      expect(catapultDist.scale ?? 1).toBeLessThan(0.8);
      const headInnerEdgeX = Math.abs(catapultDist.position[0]) - 0.21 * (catapultDist.scale ?? 1);
      expect(headInnerEdgeX).toBeGreaterThan(catapult.railX + 0.04);

      for (const frontTool of [...FRONT_TOOL_IDS, 'none'] as const) {
        for (const topTool of [...TOP_TOOL_IDS, 'none'] as const) {
          const frontColorMount = computeColorSensorMount(anchors, frontTool, topTool);
          expect(frontColorMount.position[0]).toBe(0);
          expect(frontColorMount.position[2]).toBeGreaterThan(anchors.frontZ - 0.1);
          if (frontTool === 'magnetic_picker') {
            expect(frontColorMount.bracketStyle).toBe('lower_bumper');
            expect(frontColorMount.position[1]).toBeGreaterThanOrEqual(0.19);
            expect(frontColorMount.position[1]).toBeLessThanOrEqual(0.25);
            expect(frontColorMount.pitchRad).toBeGreaterThan(-Math.PI / 2 + 0.4);
            expect(frontColorMount.pitchRad).toBeLessThan(-Math.PI / 2 + 0.7);
          }
          if (frontTool === 'servo_claw' && topTool === 'linear_slide_lift') {
            expect(frontColorMount.bracketStyle).toBe('lift_carriage');
            expect(frontColorMount.position[2]).toBeGreaterThanOrEqual(anchors.frontZ + 0.18);
            expect(frontColorMount.position[1]).toBeGreaterThanOrEqual(0.44);
          }
          if (frontTool === 'pusher_plow' && topTool === 'none') {
            expect(frontColorMount.bracketStyle).toBe('nose_bridge');
            expect(frontColorMount.position[1]).toBeGreaterThanOrEqual(anchors.frontY + 0.23);
            expect(frontColorMount.position[2]).toBeGreaterThanOrEqual(anchors.frontZ + 0.09);
          }
          if (frontTool === 'roller_intake' && (topTool === 'none' || topTool === 'catapult_launcher')) {
            expect(frontColorMount.bracketStyle).toBe('intake_arch');
            expect(frontColorMount.position[2]).toBeGreaterThan(anchors.frontZ + 0.6);
            expect(frontColorMount.pitchRad).toBeLessThan(0);
          }
          if ((frontTool === 'none' || frontTool === 'servo_claw') && topTool === 'none') {
            expect(frontColorMount.bracketStyle).toBe('nose_bridge');
            expect(frontColorMount.position[2]).toBeGreaterThanOrEqual(anchors.frontZ + 0.09);
          }

          const distMount = computeDistanceSensorMount(anchors, frontTool, topTool);
          if (
            frontTool === 'magnetic_picker' ||
            topTool === 'linear_slide_lift' ||
            topTool === 'catapult_launcher'
          ) {
            expect(distMount.position[0]).toBeLessThan(-0.3);
          } else {
            expect(distMount.position[0]).toBe(0);
          }
        }
      }
    }
  });
});
