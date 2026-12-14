import type { ChassisId, FrontToolId, TopToolId } from '../../engine';

export type Vec3 = readonly [number, number, number];

export interface ChassisAnchors {
  readonly bodyW: number;
  readonly bodyH: number;
  readonly bodyL: number;
  readonly chassisY: number;
  readonly wheelX: number;
  readonly wheelZ: number;
  readonly frontZ: number;
  readonly frontY: number;
  readonly sensorY: number;
  readonly sensorZ: number;
  readonly trackLength: number;
}

export const CHASSIS_ANCHORS: Record<ChassisId, ChassisAnchors> = {
  scout: {
    bodyW: 1.12,
    bodyH: 0.38,
    bodyL: 1.32,
    chassisY: 0.46,
    wheelX: 0.68,
    wheelZ: 0.44,
    frontZ: 0.67,
    frontY: 0.3,
    sensorY: 0.651,
    sensorZ: 0.49,
    trackLength: 1.3,
  },
  uchannel: {
    bodyW: 1.26,
    bodyH: 0.4,
    bodyL: 1.44,
    chassisY: 0.47,
    wheelX: 0.75,
    wheelZ: 0.48,
    frontZ: 0.73,
    frontY: 0.3,
    sensorY: 0.671,
    sensorZ: 0.54,
    trackLength: 1.42,
  },
  cargo: {
    bodyW: 1.28,
    bodyH: 0.42,
    bodyL: 1.68,
    chassisY: 0.48,
    wheelX: 0.77,
    wheelZ: 0.56,
    frontZ: 0.85,
    frontY: 0.3,
    sensorY: 0.691,
    sensorZ: 0.76,
    trackLength: 1.62,
  },
  titan: {
    bodyW: 1.54,
    bodyH: 0.46,
    bodyL: 1.66,
    chassisY: 0.5,
    wheelX: 0.9,
    wheelZ: 0.56,
    frontZ: 0.84,
    frontY: 0.31,
    sensorY: 0.731,
    sensorZ: 0.6,
    trackLength: 1.62,
  },
};

export interface CatapultProfile {
  readonly topY: number;
  readonly channelW: number;
  readonly railX: number;
  readonly rampStartY: number;
  readonly rampStartZ: number;
  readonly crestFrontY: number;
  readonly crestFrontZ: number;
  readonly rampDy: number;
  readonly rampDzAbs: number;
  readonly rampLen: number;
  readonly rampAngleRad: number;
  readonly normalY: number;
  readonly normalZ: number;
  readonly crestRearY: number;
  readonly crestRearZ: number;
  readonly rearExitY: number;
  readonly rearExitZ: number;
  readonly rearDeclineAngleRad: number;
  readonly scoopY: number;
  readonly scoopZ: number;
  readonly row1Pos: Vec3;
  readonly transferStations: readonly [Vec3, Vec3, Vec3];
  readonly rollerGap: number;
  readonly colorSensorPos: Vec3;
}

/**
 * Shared ~28-31 deg arched feeder ramp, 3 evenly spaced elevated black rubber
 * compression wheel stations, and steeper rear downward chute into the 3-ball cradle.
 */
export function getCatapultProfile(anchors: ChassisAnchors): CatapultProfile {
  const topY = anchors.chassisY + anchors.bodyH / 2;
  const channelW = Math.min(0.54, anchors.bodyW * 0.45);
  const railX = channelW / 2 + 0.015;

  const rampStartY = 0.075;
  const rampStartZ = anchors.frontZ + 0.68;
  const crestRearZ = -anchors.bodyL * 0.14;
  const crestFrontZ = crestRearZ + 0.2;
  const crestFrontY = topY + 0.24;
  const crestRearY = topY + 0.265;

  const rampDy = crestFrontY - rampStartY;
  const rampDzAbs = rampStartZ - crestFrontZ;
  const rampLen = Math.hypot(rampDy, rampDzAbs);
  const rampAngleRad = Math.atan2(rampDy, rampDzAbs);
  const normalY = rampDzAbs / rampLen;
  const normalZ = rampDy / rampLen;

  const rearExitY = topY + 0.005;
  const rearExitZ = -anchors.bodyL / 2 - 0.06;
  const rearDeclineAngleRad = Math.atan2(crestRearY - rearExitY, crestRearZ - rearExitZ);

  const scoopY = topY - 0.055;
  const scoopZ = -anchors.bodyL / 2 - 0.22;

  const rollerCenterOffset = 0.262;
  const rollerRadius = 0.068;
  const rampHalfThick = 0.012;
  const rollerGap = rollerCenterOffset - rollerRadius - rampHalfThick;

  const stationAt = (t: number): Vec3 => [
    0,
    rampStartY + rampDy * t + normalY * rollerCenterOffset,
    rampStartZ - rampDzAbs * t + normalZ * rollerCenterOffset,
  ];

  const row1Pos: Vec3 = [0, 0.365, anchors.frontZ + 0.7];
  const station1Pos = stationAt(1 / 3);
  const station2Pos = stationAt(2 / 3);
  const station3Pos: Vec3 = [0, crestFrontY + rollerCenterOffset, crestFrontZ + 0.03];

  const colorSensorPos: Vec3 = [0, row1Pos[1] + 0.255, row1Pos[2] + 0.08];

  return {
    topY,
    channelW,
    railX,
    rampStartY,
    rampStartZ,
    crestFrontY,
    crestFrontZ,
    rampDy,
    rampDzAbs,
    rampLen,
    rampAngleRad,
    normalY,
    normalZ,
    crestRearY,
    crestRearZ,
    rearExitY,
    rearExitZ,
    rearDeclineAngleRad,
    scoopY,
    scoopZ,
    row1Pos,
    transferStations: [station1Pos, station2Pos, station3Pos],
    rollerGap,
    colorSensorPos,
  };
}

/**
 * Attachment point on the Linear Slide Lift's front sliding carriage at Level 0
 * (low ground-pickup height just above the foam mat).
 */
export function getLiftCarriageMount(anchors: ChassisAnchors): Vec3 {
  return [0, 0.23, anchors.frontZ + 0.1];
}

/**
 * Full vertical slide travel in CAD units from Level 0 (0.23) up to the top
 * of the extrusion rails right beneath the top pulley cap at Level 2 (30 cm).
 */
export function getLiftOffsetCad(anchors: ChassisAnchors, liftVisualCm: number): number {
  const topY = anchors.chassisY + anchors.bodyH / 2;
  const maxTravel = topY + 0.58 - 0.23;
  return (Math.max(0, Math.min(30, liftVisualCm)) / 30) * maxTravel;
}

export interface DistanceSensorMount {
  readonly position: Vec3;
  readonly mastHeight: number;
  readonly scale?: number;
}

/**
 * Dynamic mounting position and mast height for the Distance Sensor so it clears
 * Linear Slide Lift rails/struts and Magnetic Picker overhead crane across all 4 chassis.
 */
export function computeDistanceSensorMount(
  anchors: ChassisAnchors,
  frontTool: FrontToolId | 'none',
  topTool: TopToolId | 'none'
): DistanceSensorMount {
  if (topTool === 'linear_slide_lift') {
    return {
      position: [-(anchors.bodyW * 0.4), anchors.sensorY, anchors.bodyL / 2 - 0.16],
      mastHeight: 0.06,
    };
  }
  if (frontTool === 'magnetic_picker') {
    return {
      position: [-(anchors.bodyW * 0.37), anchors.sensorY, anchors.bodyL / 2 - 0.13],
      mastHeight: 0.06,
    };
  }
  if (topTool === 'catapult_launcher') {
    return {
      position: [-(anchors.bodyW / 2 - 0.065), anchors.sensorY, anchors.bodyL / 2 - 0.16],
      mastHeight: 0.06,
      scale: 0.68,
    };
  }
  return {
    position: [0, anchors.sensorY, anchors.sensorZ],
    mastHeight: 0.07,
  };
}

export interface ColorSensorMountSpec {
  readonly position: Vec3;
  readonly pitchRad: number;
  readonly bracketStyle: 'intake_arch' | 'lift_carriage' | 'nose_bridge' | 'lower_bumper';
}

/**
 * Strictly front-center (`x = 0`) mount for the optical RGB Color Sensor, adapting
 * cleanly above the intake throat, on the lower grey front plate under Magnetic Picker,
 * on the Linear Slide Lift carriage, or on the front nose with zero clipping.
 */
export function computeColorSensorMount(
  anchors: ChassisAnchors,
  frontTool: FrontToolId | 'none',
  topTool: TopToolId | 'none' = 'none'
): ColorSensorMountSpec {
  if (frontTool === 'roller_intake') {
    if (topTool === 'catapult_launcher') {
      const profile = getCatapultProfile(anchors);
      return {
        position: profile.colorSensorPos,
        pitchRad: -0.44,
        bracketStyle: 'intake_arch',
      };
    }
    return {
      position: [0, anchors.frontY + 0.36, anchors.frontZ + 0.68],
      pitchRad: -0.44,
      bracketStyle: 'intake_arch',
    };
  }
  if (frontTool === 'magnetic_picker') {
    if (topTool === 'linear_slide_lift') {
      return {
        position: [0, 0.215, anchors.frontZ + 0.3],
        pitchRad: -Math.PI / 2 + 0.58,
        bracketStyle: 'lower_bumper',
      };
    }
    return {
      position: [0, 0.215, anchors.frontZ + 0.105],
      pitchRad: -Math.PI / 2 + 0.52,
      bracketStyle: 'lower_bumper',
    };
  }
  if (topTool === 'linear_slide_lift') {
    return {
      position: [0, 0.465, anchors.frontZ + 0.19],
      pitchRad: -Math.PI / 2 + 0.46,
      bracketStyle: 'lift_carriage',
    };
  }
  if (frontTool === 'pusher_plow') {
    return {
      position: [0, anchors.chassisY + anchors.bodyH * 0.29, anchors.frontZ + 0.16],
      pitchRad: -Math.PI / 2 + 0.42,
      bracketStyle: 'nose_bridge',
    };
  }
  if (frontTool === 'servo_claw') {
    return {
      position: [0, anchors.chassisY + anchors.bodyH * 0.25, anchors.frontZ + 0.11],
      pitchRad: -Math.PI / 2 + 0.44,
      bracketStyle: 'nose_bridge',
    };
  }
  return {
    position: [0, anchors.chassisY + anchors.bodyH * 0.24, anchors.frontZ + 0.11],
    pitchRad: -Math.PI / 2 + 0.3,
    bracketStyle: 'nose_bridge',
  };
}

/**
 * World mount position for the under-nose 3-channel Line Follower bar
 * suspended cleanly above the y = 0 mat and clear of wheels/treads.
 */
export function computeLineFollowerPos(anchors: ChassisAnchors): Vec3 {
  return [0, 0.068, anchors.bodyL / 2 - 0.08];
}

/**
 * World mount position for the rear-right corner GPS Locator mast,
 * shifted cleanly outboard when Catapult Launcher is mounted to clear its tower and arm.
 */
export function computeGpsPos(
  anchors: ChassisAnchors,
  topTool: TopToolId | 'none' = 'none'
): Vec3 {
  if (topTool === 'catapult_launcher') {
    return [anchors.bodyW / 2 + 0.03, anchors.sensorY, -anchors.bodyL / 2 + 0.2];
  }
  return [anchors.bodyW / 2 - 0.12, anchors.sensorY, -anchors.bodyL / 2 + 0.14];
}

export const CAD_COLORS = {
  // Chassis & hardware neutrals (satin clearcoat ABS + brushed metal + matte rubber)
  chassisWhite: '#F7F6F2',
  chassisTeal: '#0D9488',
  chassisDeepTeal: '#115E59',
  chassisMint: '#CCFBF1',
  sunnyYellow: '#FACC15',
  warmAmber: '#F59E0B',
  silverMetal: '#CBD5E1',
  steelDark: '#52525B',
  anodizedSlate: '#2F3B4C',
  subframeSlate: '#2B3646',
  seamGroove: '#3E4C5E',
  rubberDark: '#1F242B',
  rubberTread: '#16191F',

  // Semantic category accents
  movementBlue: '#2563EB',
  movementLight: '#60A5FA',
  manipulatorOrange: '#EA580C',
  manipulatorLight: '#FDBA74',
  latexBand: '#E8B87D',
  latexBandAlt: '#F0C68B',
  sensorViolet: '#7C3AED',
  sensorLight: '#C4B5FD',
  sensorCyan: '#22D3EE',
  ledGreen: '#10B981',
  copperCoil: '#D97706',
} as const;
