import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_ROBOT_CONFIG, Physics2DWorld } from '../../src/engine';
import {
  MAX_STACK_DEPTH,
  evaluatePlacement,
  evaluateRobotPose,
  getElementPhysicalHeightM,
  pickElementByRay3D,
  resolveSupportTargetFromRay3D,
  type Ray3D,
} from '../../src/arena/fieldPlacement';
import { worldTo3D } from '../../src/arena/arena3DMath';
import {
  compileFieldToArenaConfig,
  createEmptyFieldLayout,
  hitTestFieldElement,
} from '../../src/arena/fieldTypes';
import { en, vi } from '../../src/i18n';
import { useRobotStore } from '../../src/store/robotStore';
import { useSandboxStore } from '../../src/store/sandboxStore';

describe('Field Placement Overlap Prevention & Smart Vertical Stacking', () => {
  beforeEach(() => {
    useRobotStore.setState({ config: DEFAULT_ROBOT_CONFIG });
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

  it('rejects overlapping walls, rotated obstacles, goals, and robot footprint', () => {
    const store = useSandboxStore.getState();

    // Cannot place solid wall directly onto robot start pose (0.9, 1.8)
    const blockedByRobot = store.addElement('wall', 0.9, 1.8);
    expect(blockedByRobot).toBeNull();
    expect(useSandboxStore.getState().layout.elements).toHaveLength(0);

    // Place wall cleanly away from robot
    const wall1 = store.addElement('wall', 2.0, 2.0);
    expect(wall1).not.toBeNull();

    // Cannot place a second wall overlapping wall1 (even rotated 45 deg)
    const overlappingWall = store.addElement('wall', 2.1, 2.0, {
      rotationRad: Math.PI / 4,
    });
    expect(overlappingWall).toBeNull();

    // Cannot place a ball or goal inside wall1
    expect(store.addElement('game_ball', 2.0, 2.0)).toBeNull();
    expect(store.addElement('elevated_goal', 2.0, 2.0)).toBeNull();

    // Adjacent wall touching cleanly end-to-end is allowed
    const adjacentWall = store.addElement('wall', 2.61, 2.0);
    expect(adjacentWall).not.toBeNull();
  });

  it('supports smart vertical stacking up to MAX_STACK_DEPTH and rejects unstable stacks on balls', () => {
    const store = useSandboxStore.getState();

    const crate = store.addElement('heavy_crate', 2.1, 1.8);
    expect(crate).not.toBeNull();
    expect(crate!.baseY).toBe(0);

    // Stack metal cube on heavy crate
    const cube1 = store.addElement('metal_cube', 2.1, 1.8);
    expect(cube1).not.toBeNull();
    expect(cube1!.supportId).toBe(crate!.id);
    expect(cube1!.baseY).toBeCloseTo(getElementPhysicalHeightM(crate!), 3);

    // Stack game ball atop cube1 (depth = 3 == MAX_STACK_DEPTH)
    const topBall = store.addElement('game_ball', 2.1, 1.8);
    expect(topBall).not.toBeNull();
    expect(topBall!.supportId).toBe(cube1!.id);
    expect(topBall!.baseY).toBeCloseTo(
      cube1!.baseY + getElementPhysicalHeightM(cube1!),
      3
    );

    // Clicking the stack selects the top item first
    const hit = hitTestFieldElement(useSandboxStore.getState().layout, 2.1, 1.8);
    expect(hit?.id).toBe(topBall!.id);

    // Cannot stack a 4th item above MAX_STACK_DEPTH / on top of a round ball
    const fourth = store.addElement('metal_cube', 2.1, 1.8);
    expect(fourth).toBeNull();
    expect(MAX_STACK_DEPTH).toBe(3);

    // Ground ball on its own cannot have anything stacked on top of it
    const groundBall = store.addElement('game_ball', 1.5, 1.2);
    expect(groundBall).not.toBeNull();
    expect(store.addElement('metal_cube', 1.5, 1.2)).toBeNull();
  });

  it('stacks items cleanly onto L1/L2 elevated goals and settles stacks when support is removed', () => {
    const store = useSandboxStore.getState();
    const goal = store.addElement('elevated_goal', 2.4, 1.8, { tier: 1 });
    expect(goal).not.toBeNull();

    const ballOnGoal = store.addElement('game_ball', 2.4, 1.8);
    expect(ballOnGoal).not.toBeNull();
    expect(ballOnGoal!.baseY).toBeCloseTo(0.18, 3);
    expect(ballOnGoal!.supportId).toBe(goal!.id);

    // Upgrading goal tier L1 -> L2 raises the supported piece cleanly
    store.updateElement(goal!.id, { tier: 2 });
    const raisedBall = useSandboxStore
      .getState()
      .layout.elements.find((e) => e.id === ballOnGoal!.id)!;
    expect(raisedBall.baseY).toBeCloseTo(0.34, 3);

    // Dragging the goal moves the supported ball with it
    expect(store.updateElement(goal!.id, { x: 2.7, y: 1.8 })).toBe(true);
    const movedBall = useSandboxStore
      .getState()
      .layout.elements.find((e) => e.id === ballOnGoal!.id)!;
    expect(movedBall.x).toBeCloseTo(2.7, 2);

    // Removing the goal settles the ball safely onto the floor (baseY = 0)
    store.removeElement(goal!.id);
    const settledBall = useSandboxStore
      .getState()
      .layout.elements.find((e) => e.id === ballOnGoal!.id)!;
    expect(settledBall.baseY).toBe(0);
    expect(settledBall.supportId).toBeNull();
  });

  it('allows floor lines & solid pieces on floor pads while preventing floor pad overlap', () => {
    const store = useSandboxStore.getState();
    const pad = store.addElement('color_pad', 1.83, 1.83);
    expect(pad).not.toBeNull();

    // Slip zone cannot overlap color pad
    expect(store.addElement('slip_zone', 1.83, 1.83)).toBeNull();

    // Floor lines and solid pieces can rest cleanly on top of a color pad
    expect(store.addElement('line_straight', 1.83, 1.83)).not.toBeNull();
    expect(store.addElement('metal_cube', 1.83, 1.83)).not.toBeNull();
  });

  it('prevents duplicateElement and setRobotStartPose from overlapping existing solid items', () => {
    const store = useSandboxStore.getState();
    const wall = store.addElement('wall', 1.83, 1.83)!;
    const dup = store.duplicateElement(wall.id);
    expect(dup).not.toBeNull();

    const overlapCheck = evaluatePlacement(
      {
        type: dup!.type,
        x: dup!.x,
        y: dup!.y,
        rotationRad: dup!.rotationRad,
        tier: dup!.tier,
        widthM: dup!.widthM,
        heightM: dup!.heightM,
        radiusM: dup!.radiusM,
      },
      {
        ...useSandboxStore.getState().layout,
        elements: [wall],
      },
      DEFAULT_ROBOT_CONFIG
    );
    expect(overlapCheck.valid).toBe(true);

    // Moving robot onto wall is blocked, while pure rotation still succeeds
    expect(store.setRobotStartPose(1.8, 1.8)).toBe(false);
    expect(store.setRobotStartPose(0.9, 1.8, Math.PI / 4)).toBe(true);
    expect(
      evaluateRobotPose(1.8, 1.8, useSandboxStore.getState().layout, DEFAULT_ROBOT_CONFIG).valid
    ).toBe(false);
  });

  it('keeps stacked pieces stable in Physics2DWorld simulation', () => {
    const store = useSandboxStore.getState();
    const crate = store.addElement('heavy_crate', 2.135, 1.83)!;
    const cube = store.addElement('metal_cube', 2.135, 1.83)!;
    const arena = compileFieldToArenaConfig(useSandboxStore.getState().layout);
    const world = new Physics2DWorld(DEFAULT_ROBOT_CONFIG, arena);

    for (let i = 0; i < 10; i++) world.step(1 / 30);
    const simCrate = world.getObjects().find((o) => o.id === crate.id)!;
    const simCube = world.getObjects().find((o) => o.id === cube.id)!;
    expect(simCube.x).toBeCloseTo(simCrate.x, 4);
    expect(simCube.y).toBeCloseTo(simCrate.y, 4);
    expect(simCube.baseY).toBeCloseTo(0.19, 3);
  });

  it('maintains EN/VI key parity for sandbox.placement feedback', () => {
    expect(Object.keys(vi.sandbox.placement)).toEqual(Object.keys(en.sandbox.placement));
  });

  it('picks elevated elements accurately via 3D perspective rays even when floor projection misses', () => {
    const store = useSandboxStore.getState();
    const crate = store.addElement('heavy_crate', 2.0, 2.5, undefined, { skipSnap: true })!;
    expect(crate.baseY).toBe(0);

    // Aim an angled camera ray at the top center of the heavy crate (y = 0.19m).
    // At y = 0 behind the crate, this angled ray hits outside/behind the crate's floor footprint.
    const topCenter3D = worldTo3D(crate.x, crate.y);
    const camPos: readonly [number, number, number] = [0, 5.15, 3.85];
    const targetPt: readonly [number, number, number] = [topCenter3D[0], 0.19, topCenter3D[2]];
    const dirVec = [
      targetPt[0] - camPos[0],
      targetPt[1] - camPos[1],
      targetPt[2] - camPos[2],
    ];
    const len = Math.hypot(dirVec[0], dirVec[1], dirVec[2]);
    const ray: Ray3D = {
      origin: camPos,
      direction: [dirVec[0] / len, dirVec[1] / len, dirVec[2] / len],
    };

    const pickCrate = pickElementByRay3D(ray, useSandboxStore.getState().layout);
    expect(pickCrate?.element.id).toBe(crate.id);

    // Resolve support target on an off-grid crate with snapToGrid ON
    const supportTarget = resolveSupportTargetFromRay3D(
      ray,
      'metal_cube',
      0.075,
      useSandboxStore.getState().layout
    );
    expect(supportTarget).not.toBeNull();
    expect(supportTarget!.stackable).toBe(true);
    expect(supportTarget!.hitElement.id).toBe(crate.id);

    // Placing with skipSnap: true stacks cleanly even though crate is off-grid
    const cube = store.addElement('metal_cube', supportTarget!.x, supportTarget!.y, undefined, {
      skipSnap: true,
    });
    expect(cube).not.toBeNull();
    expect(cube!.supportId).toBe(crate.id);
    expect(cube!.baseY).toBeCloseTo(0.19, 3);

    // Aiming at the top of the stacked cube now picks the upper cube first
    const cubeTop3D = worldTo3D(cube!.x, cube!.y);
    const cubeTopY = cube!.baseY + getElementPhysicalHeightM(cube!);
    const dir2 = [
      cubeTop3D[0] - camPos[0],
      cubeTopY - camPos[1],
      cubeTop3D[2] - camPos[2],
    ];
    const len2 = Math.hypot(dir2[0], dir2[1], dir2[2]);
    const pickTop = pickElementByRay3D(
      { origin: camPos, direction: [dir2[0] / len2, dir2[1] / len2, dir2[2] / len2] },
      useSandboxStore.getState().layout
    );
    expect(pickTop?.element.id).toBe(cube!.id);
  });

  it('stacks 3 heavy crates vertically, rejects a 4th, and supports drag-to-stack and unstack', () => {
    const store = useSandboxStore.getState();
    const crate1 = store.addElement('heavy_crate', 2.0, 1.5, undefined, { skipSnap: true })!;
    const crate2 = store.addElement('heavy_crate', 2.0, 1.5, undefined, { skipSnap: true })!;
    const crate3 = store.addElement('heavy_crate', 2.0, 1.5, undefined, { skipSnap: true })!;
    expect(crate1.baseY).toBe(0);
    expect(crate2.baseY).toBeCloseTo(0.19, 3);
    expect(crate3.baseY).toBeCloseTo(0.38, 3);
    expect(crate3.supportId).toBe(crate2.id);
    expect(store.addElement('heavy_crate', 2.0, 1.5, undefined, { skipSnap: true })).toBeNull();

    // Drag a separate metal cube from open floor onto a separate heavy crate, then back off
    const baseCrate = store.addElement('heavy_crate', 1.5, 2.5, undefined, { skipSnap: true })!;
    const looseCube = store.addElement('metal_cube', 1.0, 2.5, undefined, { skipSnap: true })!;
    expect(looseCube.baseY).toBe(0);

    expect(store.updateElement(looseCube.id, { x: baseCrate.x, y: baseCrate.y })).toBe(true);
    const stacked = useSandboxStore
      .getState()
      .layout.elements.find((e) => e.id === looseCube.id)!;
    expect(stacked.supportId).toBe(baseCrate.id);
    expect(stacked.baseY).toBeCloseTo(0.19, 3);

    expect(store.updateElement(looseCube.id, { x: 1.0, y: 2.5 })).toBe(true);
    const unstacked = useSandboxStore
      .getState()
      .layout.elements.find((e) => e.id === looseCube.id)!;
    expect(unstacked.supportId).toBeNull();
    expect(unstacked.baseY).toBe(0);
  });

  it('stacks catapult_basket, heavy_crate, and game_cube onto elevated_goal like real-world field structures', () => {
    const store = useSandboxStore.getState();
    const goal1 = store.addElement('elevated_goal', 1.5, 1.2, { tier: 1 })!;
    const basketOnGoal = store.addElement('catapult_basket', 1.5, 1.2);
    expect(basketOnGoal).not.toBeNull();
    expect(basketOnGoal!.supportId).toBe(goal1.id);
    expect(basketOnGoal!.baseY).toBeCloseTo(0.18, 3);

    const goal2 = store.addElement('elevated_goal', 2.4, 1.2, { tier: 2 })!;
    const crateOnGoal = store.addElement('heavy_crate', 2.4, 1.2);
    expect(crateOnGoal).not.toBeNull();
    expect(crateOnGoal!.supportId).toBe(goal2.id);
    expect(crateOnGoal!.baseY).toBeCloseTo(0.34, 3);

    const gameCubeOnCrate = store.addElement('game_cube', 2.4, 1.2);
    expect(gameCubeOnCrate).not.toBeNull();
    expect(gameCubeOnCrate!.supportId).toBe(crateOnGoal!.id);
    expect(gameCubeOnCrate!.baseY).toBeCloseTo(0.53, 3);
  });
});
