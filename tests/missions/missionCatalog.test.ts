import { describe, expect, it } from 'vitest';
import {
  createEmptyFieldLayout,
  type FieldElement,
  type FieldElementType,
} from '../../src/arena/fieldTypes';
import { evaluatePlacement, evaluateRobotPose } from '../../src/arena/fieldPlacement';
import {
  PART_CATALOG,
  checkPreFlight,
  parse,
  validateManipulatorPairing,
} from '../../src/engine';
import { en, vi } from '../../src/i18n';
import {
  MISSION_CATALOG,
  evaluateHardwareReadiness,
} from '../../src/missions';

describe('Mission Catalog Integrity & Curriculum Coverage', () => {
  it('defines 10 unique missions with complete EN/VI copy and valid i18n parity', () => {
    expect(MISSION_CATALOG).toHaveLength(10);
    expect(Object.keys(vi.missions)).toEqual(Object.keys(en.missions));
    expect(Object.keys(vi.missions.difficulty)).toEqual(Object.keys(en.missions.difficulty));
    expect(Object.keys(vi.missions.hardware)).toEqual(Object.keys(en.missions.hardware));
    expect(Object.keys(vi.missions.completeBanner)).toEqual(
      Object.keys(en.missions.completeBanner)
    );

    const ids = new Set(MISSION_CATALOG.map((m) => m.id));
    const codes = new Set(MISSION_CATALOG.map((m) => m.code));
    expect(ids.size).toBe(10);
    expect(codes.size).toBe(10);

    for (const mission of MISSION_CATALOG) {
      expect(['beginner', 'intermediate', 'advanced']).toContain(mission.difficulty);
      expect(mission.title.en.trim().length).toBeGreaterThan(0);
      expect(mission.title.vi.trim().length).toBeGreaterThan(0);
      expect(mission.summary.en.trim().length).toBeGreaterThan(0);
      expect(mission.summary.vi.trim().length).toBeGreaterThan(0);
      expect(mission.brief.en.trim().length).toBeGreaterThan(0);
      expect(mission.brief.vi.trim().length).toBeGreaterThan(0);
      expect(mission.hint.en.trim().length).toBeGreaterThan(0);
      expect(mission.hint.vi.trim().length).toBeGreaterThan(0);
      expect(mission.objectives.length).toBeGreaterThan(0);
      for (const obj of mission.objectives) {
        expect(obj.label.en.trim().length).toBeGreaterThan(0);
        expect(obj.label.vi.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('validates hardware pairings, featured part IDs, readiness, and starter code pre-flight for all 10 missions', () => {
    for (const mission of MISSION_CATALOG) {
      for (const partId of mission.featuredParts) {
        expect(PART_CATALOG[partId]).toBeDefined();
      }
      expect(validateManipulatorPairing(mission.recommendedConfig).valid).toBe(true);

      const readiness = evaluateHardwareReadiness(mission.recommendedConfig, mission);
      expect(readiness.ready).toBe(true);
      expect(readiness.missingPartIds).toHaveLength(0);

      for (const locale of ['en', 'vi'] as const) {
        const src = mission.starterCode[locale];
        const ast = parse(src);
        const pf = checkPreFlight(ast, mission.recommendedConfig);
        expect(pf.ok).toBe(true);
      }
    }
  });

  it('validates sequential non-overlapping placement, stacking integrity, and objective targets for every mission', () => {
    for (const mission of MISSION_CATALOG) {
      const elements = mission.layout.elements;
      const elementIds = new Set(elements.map((e) => e.id));
      expect(elementIds.size).toBe(elements.length);

      // Build sequentially with evaluatePlacement to verify zero clipping, valid bounds, and exact stacking
      let runningLayout = {
        ...createEmptyFieldLayout(),
        startPose: mission.layout.startPose,
        elements: [] as FieldElement[],
      };

      for (const el of elements) {
        const evalRes = evaluatePlacement(
          {
            type: el.type,
            x: el.x,
            y: el.y,
            rotationRad: el.rotationRad,
            tier: el.tier,
            widthM: el.widthM,
            heightM: el.heightM,
            radiusM: el.radiusM,
          },
          runningLayout,
          mission.recommendedConfig
        );
        expect(evalRes.valid).toBe(true);
        expect(evalRes.x).toBeCloseTo(el.x, 3);
        expect(evalRes.y).toBeCloseTo(el.y, 3);
        expect(evalRes.baseY).toBeCloseTo(el.baseY, 3);
        if (el.supportId) {
          expect(evalRes.supportId).toBe(el.supportId);
        } else {
          expect(evalRes.supportId).toBeNull();
        }
        runningLayout = {
          ...runningLayout,
          elements: [...runningLayout.elements, el],
        };
      }

      const robotCheck = evaluateRobotPose(
        mission.layout.startPose.position.x,
        mission.layout.startPose.position.y,
        mission.layout,
        mission.recommendedConfig
      );
      expect(robotCheck.valid).toBe(true);

      for (const obj of mission.objectives) {
        if ('padId' in obj.condition) {
          expect(elementIds.has(obj.condition.padId)).toBe(true);
        }
        if ('goalId' in obj.condition) {
          expect(elementIds.has(obj.condition.goalId)).toBe(true);
        }
      }
    }
  });

  it('covers all distinct drivetrains, manipulators, sensors, and Sandbox field elements across the curriculum', () => {
    const usedParts = new Set<string>();
    const usedElements = new Set<FieldElementType>();
    let stackedCount = 0;

    for (const mission of MISSION_CATALOG) {
      usedParts.add(mission.recommendedConfig.drivetrain);
      if (mission.recommendedConfig.frontTool !== 'none') {
        usedParts.add(mission.recommendedConfig.frontTool);
      }
      if (mission.recommendedConfig.topTool !== 'none') {
        usedParts.add(mission.recommendedConfig.topTool);
      }
      for (const [sid, enabled] of Object.entries(mission.recommendedConfig.sensors)) {
        if (enabled) usedParts.add(sid);
      }
      for (const el of mission.layout.elements) {
        usedElements.add(el.type);
        if (el.baseY > 0) stackedCount += 1;
      }
    }

    expect(usedParts.has('grip')).toBe(true);
    expect(usedParts.has('treads')).toBe(true);
    expect(usedParts.has('mecanum')).toBe(true);
    expect(usedParts.has('omni')).toBe(true);

    expect(usedParts.has('pusher_plow')).toBe(true);
    expect(usedParts.has('magnetic_picker')).toBe(true);
    expect(usedParts.has('roller_intake')).toBe(true);
    expect(usedParts.has('catapult_launcher')).toBe(true);
    expect(usedParts.has('servo_claw')).toBe(true);
    expect(usedParts.has('linear_slide_lift')).toBe(true);

    expect(usedParts.has('distance')).toBe(true);
    expect(usedParts.has('lineFollower')).toBe(true);
    expect(usedParts.has('gps')).toBe(true);
    expect(usedParts.has('color')).toBe(true);

    const requiredElements: readonly FieldElementType[] = [
      'game_ball',
      'game_cube',
      'metal_cube',
      'heavy_crate',
      'wall',
      'low_barrier',
      'line_straight',
      'line_curve',
      'color_pad',
      'elevated_goal',
      'catapult_basket',
    ];
    for (const elType of requiredElements) {
      expect(usedElements.has(elType)).toBe(true);
    }

    expect(stackedCount).toBeGreaterThanOrEqual(2);
  });
});
