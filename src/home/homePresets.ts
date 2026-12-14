import type { RobotConfig } from '../engine';

export type HeroPresetId = 'scout' | 'launcher' | 'lifter';

export interface HeroRobotPreset {
  readonly id: HeroPresetId;
  readonly accent: string;
  readonly config: RobotConfig;
}

export const HERO_ROBOT_PRESETS: readonly HeroRobotPreset[] = [
  {
    id: 'scout',
    accent: '#0F766E',
    config: {
      chassis: 'scout',
      drivetrain: 'grip',
      frontTool: 'none',
      topTool: 'none',
      sensors: { distance: true, color: false, lineFollower: true, gps: false },
    },
  },
  {
    id: 'launcher',
    accent: '#EA580C',
    config: {
      chassis: 'uchannel',
      drivetrain: 'omni',
      frontTool: 'roller_intake',
      topTool: 'catapult_launcher',
      sensors: { distance: true, color: false, lineFollower: false, gps: false },
    },
  },
  {
    id: 'lifter',
    accent: '#2563EB',
    config: {
      chassis: 'cargo',
      drivetrain: 'mecanum',
      frontTool: 'servo_claw',
      topTool: 'linear_slide_lift',
      sensors: { distance: false, color: true, lineFollower: false, gps: true },
    },
  },
];
