import { PART_CATALOG, type RobotConfig } from '../engine';
import { FIELD_HEIGHT_M, FIELD_WIDTH_M } from './fieldTypes';

export const ROBOT_CAD_SCALE = 0.245;

export const ELEVATED_GOAL_HEIGHTS: Readonly<Record<1 | 2, number>> = {
  1: 0.18,
  2: 0.34,
};

export const CATAPULT_BASKET_HEIGHT = 0.24;
export const WALL_HEIGHT = 0.28;
export const LOW_BARRIER_HEIGHT = 0.08;
export const PERIMETER_WALL_HEIGHT = 0.305;

export function worldTo3D(
  wx: number,
  wy: number,
  widthM = FIELD_WIDTH_M,
  heightM = FIELD_HEIGHT_M
): [number, number, number] {
  return [wx - widthM / 2, 0, heightM / 2 - wy];
}

export function threeToWorld(
  tx: number,
  tz: number,
  widthM = FIELD_WIDTH_M,
  heightM = FIELD_HEIGHT_M
): { x: number; y: number } {
  return {
    x: tx + widthM / 2,
    y: heightM / 2 - tz,
  };
}

/**
 * `RobotAssembly` nose points along local +Z, whereas `Physics2DWorld`
 * defines `headingRad = 0` along +X (and +PI/2 along +Y / -Z).
 */
export function headingRadToThreeRotY(headingRad: number): number {
  return headingRad + Math.PI / 2;
}

export function getRobotRotateHandleWorld(
  robotX: number,
  robotY: number,
  headingRad: number,
  config: RobotConfig
): { x: number; y: number } {
  const hitbox = PART_CATALOG[config.chassis].hitbox;
  const dist = Math.max(hitbox.widthM, hitbox.lengthM) / 2 + 0.18;
  return {
    x: robotX + Math.cos(headingRad) * dist,
    y: robotY + Math.sin(headingRad) * dist,
  };
}
