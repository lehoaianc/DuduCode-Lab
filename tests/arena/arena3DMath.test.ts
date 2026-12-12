import { describe, expect, it } from 'vitest';
import { DEFAULT_ROBOT_CONFIG } from '../../src/engine';
import {
  ROBOT_CAD_SCALE,
  getRobotRotateHandleWorld,
  headingRadToThreeRotY,
  threeToWorld,
  worldTo3D,
} from '../../src/arena/arena3DMath';
import { en, vi } from '../../src/i18n';

describe('Arena 3D Coordinate Math & Camera i18n', () => {
  it('round-trips worldTo3D and threeToWorld across field corners and center', () => {
    const samples = [
      { x: 0, y: 0 },
      { x: 1.8, y: 1.8 },
      { x: 3.6, y: 3.6 },
      { x: 0.9, y: 2.4 },
    ];

    for (const pt of samples) {
      const [tx, ty, tz] = worldTo3D(pt.x, pt.y);
      expect(ty).toBe(0);
      const back = threeToWorld(tx, tz);
      expect(back.x).toBeCloseTo(pt.x, 6);
      expect(back.y).toBeCloseTo(pt.y, 6);
    }

    // Center of 3.60m x 3.60m field maps to Three.js origin (0, 0, 0)
    expect(worldTo3D(1.8, 1.8)).toEqual([0, 0, 0]);
  });

  it('maps Physics2D headingRad to Three.js RobotAssembly Y rotation accurately', () => {
    const forwardVecFromRotY = (rotY: number) => ({
      tx: Math.sin(rotY),
      tz: Math.cos(rotY),
    });

    // headingRad = 0 -> faces +X in world (+X in Three.js)
    const east = forwardVecFromRotY(headingRadToThreeRotY(0));
    expect(east.tx).toBeCloseTo(1, 6);
    expect(east.tz).toBeCloseTo(0, 6);

    // headingRad = +PI/2 -> faces +Y in world (-Z in Three.js)
    const north = forwardVecFromRotY(headingRadToThreeRotY(Math.PI / 2));
    expect(north.tx).toBeCloseTo(0, 6);
    expect(north.tz).toBeCloseTo(-1, 6);

    // headingRad = PI -> faces -X in world (-X in Three.js)
    const west = forwardVecFromRotY(headingRadToThreeRotY(Math.PI));
    expect(west.tx).toBeCloseTo(-1, 6);
    expect(west.tz).toBeCloseTo(0, 6);

    // headingRad = -PI/2 -> faces -Y in world (+Z in Three.js)
    const south = forwardVecFromRotY(headingRadToThreeRotY(-Math.PI / 2));
    expect(south.tx).toBeCloseTo(0, 6);
    expect(south.tz).toBeCloseTo(1, 6);
  });

  it('places the 3D robot rotate handle cleanly ahead of the nose and keeps EN/VI camera keys in parity', () => {
    expect(ROBOT_CAD_SCALE).toBeGreaterThan(0.2);
    const handle = getRobotRotateHandleWorld(1.0, 1.0, 0, DEFAULT_ROBOT_CONFIG);
    expect(handle.x).toBeGreaterThan(1.25);
    expect(handle.y).toBeCloseTo(1.0, 6);

    expect(Object.keys(vi.sandbox.camera)).toEqual(Object.keys(en.sandbox.camera));
  });
});
