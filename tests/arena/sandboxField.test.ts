import { beforeEach, describe, expect, it } from 'vitest';
import {
  ELEMENT_COLORS,
  FIELD_ELEMENT_CATALOG,
  FIELD_HEIGHT_M,
  FIELD_WIDTH_M,
  compileFieldToArenaConfig,
  createEmptyFieldLayout,
  createFieldElement,
  hitTestFieldElement,
  snapCoordinate,
  type FieldElementType,
} from '../../src/arena/fieldTypes';
import { useSandboxStore } from '../../src/store/sandboxStore';

describe('Sandbox Field Schema & Store', () => {
  beforeEach(() => {
    useSandboxStore.setState({
      layout: createEmptyFieldLayout(),
      selectedElementId: null,
      robotSelected: false,
      placementTool: null,
      placementColor: 'red',
      placementTier: 1,
      placementRotationRad: 0,
      snapToGrid: true,
      showTrail: true,
      consoleLogs: [],
    });
  });

  it('starts as a clean empty standard 3.60m x 3.60m competition field', () => {
    const layout = useSandboxStore.getState().layout;
    expect(layout.widthM).toBe(FIELD_WIDTH_M);
    expect(layout.heightM).toBe(FIELD_HEIGHT_M);
    expect(layout.elements).toHaveLength(0);
    expect(layout.startPose.position.x).toBeCloseTo(0.9, 3);
    expect(layout.startPose.position.y).toBeCloseTo(1.8, 3);
  });

  it('compiles all 12 field element types cleanly into ArenaConfig', () => {
    const allTypes = Object.keys(FIELD_ELEMENT_CATALOG) as FieldElementType[];
    expect(allTypes).toHaveLength(12);

    const store = useSandboxStore.getState();
    allTypes.forEach((type, idx) => {
      const placed = store.addElement(
        type,
        0.6 + (idx % 4) * 0.75,
        0.6 + Math.floor(idx / 4) * 0.75
      );
      expect(placed, `Failed to place ${type}`).not.toBeNull();
    });

    const arena = compileFieldToArenaConfig(useSandboxStore.getState().layout);
    expect(arena.infiniteBattery).toBe(true);
    expect(arena.objects).toHaveLength(4); // game_ball, game_cube, metal_cube, heavy_crate
    expect(arena.obstacles).toHaveLength(2); // wall, low_barrier
    expect(arena.linePaths).toHaveLength(2); // line_straight, line_curve
    expect(arena.colorZones).toHaveLength(1); // color_pad
    expect(arena.surfaceZones).toHaveLength(1); // slip_zone
    expect(arena.goalZones).toHaveLength(2); // elevated_goal, catapult_basket
  });

  it('supports adding, dragging, rotating, duplicating, hit-testing, and clearing elements', () => {
    const store = useSandboxStore.getState();
    const wall = store.addElement('wall', 1.5, 1.5)!;
    expect(wall).not.toBeNull();
    expect(useSandboxStore.getState().selectedElementId).toBe(wall.id);

    const hit = hitTestFieldElement(useSandboxStore.getState().layout, wall.x, wall.y);
    expect(hit?.id).toBe(wall.id);

    store.rotatePlacement(45);
    const rotated = useSandboxStore.getState().layout.elements.find((e) => e.id === wall.id)!;
    expect(rotated.rotationRad).toBeCloseTo(Math.PI / 4, 4);

    const dup = store.duplicateElement(wall.id);
    expect(dup).not.toBeNull();
    expect(useSandboxStore.getState().layout.elements).toHaveLength(2);

    store.removeElement(wall.id);
    expect(useSandboxStore.getState().layout.elements).toHaveLength(1);

    store.clearElements();
    expect(useSandboxStore.getState().layout.elements).toHaveLength(0);
  });

  it('repositions and orients the robot freely inside field bounds', () => {
    const store = useSandboxStore.getState();
    store.setRobotStartPose(2.4, 2.8, Math.PI / 2);
    const pose = useSandboxStore.getState().layout.startPose;
    expect(pose.position.x).toBeCloseTo(2.4, 3);
    expect(pose.position.y).toBeCloseTo(2.8, 3);
    expect(pose.headingRad).toBeCloseTo(Math.PI / 2, 4);

    // Clamps outside field bounds
    store.setRobotStartPose(99, -10);
    const clamped = useSandboxStore.getState().layout.startPose;
    expect(clamped.position.x).toBeLessThan(FIELD_WIDTH_M);
    expect(clamped.position.y).toBeGreaterThan(0);

    store.resetRobotStartPose();
    expect(useSandboxStore.getState().layout.startPose.headingRad).toBe(0);
  });

  it('prioritizes small pieces over underlying floor pads during hit-testing', () => {
    const pad = createFieldElement('color_pad', 1.8, 1.8, { color: 'yellow' });
    const ball = createFieldElement('game_ball', 1.8, 1.8, { color: 'red' });
    const layout = {
      ...createEmptyFieldLayout(),
      elements: [pad, ball],
    };

    const hit = hitTestFieldElement(layout, 1.8, 1.8);
    expect(hit?.id).toBe(ball.id);
    expect(snapCoordinate(0.62, true)).toBeCloseTo(0.6, 4);
  });

  it('restricts element colors strictly to Red, Blue, and Yellow', () => {
    expect(ELEMENT_COLORS).toEqual(['red', 'blue', 'yellow']);
    for (const meta of Object.values(FIELD_ELEMENT_CATALOG)) {
      expect(ELEMENT_COLORS).toContain(meta.defaultColor);
    }
  });
});
