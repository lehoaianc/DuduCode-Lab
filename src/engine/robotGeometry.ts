import type { ChassisId, RobotConfig } from './robotCatalog';

/** Uniform scale converting CAD units into metric arena coordinates (meters). */
export const ROBOT_CAD_SCALE_M = 0.245;

export interface ChassisDimensionSpec {
  readonly bodyW: number;
  readonly bodyH: number;
  readonly bodyL: number;
  readonly chassisY: number;
  readonly wheelX: number;
  readonly wheelZ: number;
  readonly frontZ: number;
  readonly frontY: number;
  sensorY: number;
  sensorZ: number;
}

export const CHASSIS_SPECS_CAD: Readonly<Record<ChassisId, ChassisDimensionSpec>> = {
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
  },
};

export type ColliderRole =
  | 'chassis'
  | 'tool_solid'
  | 'intake_drum'
  | 'tool_lifted'
  | 'rear_scoop';

/**
 * Axis-aligned collider box in robot-local horizontal coordinates (meters):
 * `+fwd` = forward along heading, `+lat` = robot left.
 */
export interface LocalColliderBox {
  readonly minFwd: number;
  readonly maxFwd: number;
  readonly minLat: number;
  readonly maxLat: number;
  readonly role: ColliderRole;
}

export interface IntakeMouthZone {
  readonly minFwd: number;
  readonly maxFwd: number;
  readonly maxAbsLat: number;
  readonly drumFrontFwdM: number;
}

export interface ClawPocketZone {
  readonly minFwd: number;
  readonly maxFwd: number;
  readonly maxAbsLat: number;
  readonly gripFwdM: number;
}

export interface MagnetDiscZone {
  readonly discFwdM: number;
  readonly discRadiusM: number;
}

export interface RobotColliderProfile {
  readonly colliders: readonly LocalColliderBox[];
  readonly maxFwdM: number;
  readonly maxBackM: number;
  readonly maxHalfWidthM: number;
  readonly intakeMouth: IntakeMouthZone | null;
  readonly clawPocket: ClawPocketZone | null;
  readonly magnetDisc: MagnetDiscZone | null;
  readonly catapultScoopFwdM: number | null;
  readonly catapultScoopHeightM: number;
  readonly catapultBasketHalfWM: number;
}

export interface ColliderDynamicState {
  readonly clawClosed: boolean;
  readonly holding: boolean;
  readonly liftLevel: number;
}

export function getRobotColliderProfile(
  config: RobotConfig,
  state: ColliderDynamicState
): RobotColliderProfile {
  const S = ROBOT_CAD_SCALE_M;
  const spec = CHASSIS_SPECS_CAD[config.chassis];
  const halfW = (spec.bodyW / 2) * S;
  const halfL = (spec.bodyL / 2) * S;
  const frontBulkhead = spec.frontZ * S;
  const wheelHalfFwd = (spec.wheelZ + 0.25) * S;
  const wheelOuterLat = (spec.wheelX + 0.12) * S;

  const colliders: LocalColliderBox[] = [
    {
      minFwd: -halfL,
      maxFwd: frontBulkhead,
      minLat: -halfW,
      maxLat: halfW,
      role: 'chassis',
    },
    {
      minFwd: -wheelHalfFwd,
      maxFwd: wheelHalfFwd,
      minLat: halfW,
      maxLat: wheelOuterLat,
      role: 'chassis',
    },
    {
      minFwd: -wheelHalfFwd,
      maxFwd: wheelHalfFwd,
      minLat: -wheelOuterLat,
      maxLat: -halfW,
      role: 'chassis',
    },
  ];

  let intakeMouth: IntakeMouthZone | null = null;
  let clawPocket: ClawPocketZone | null = null;
  let magnetDisc: MagnetDiscZone | null = null;

  if (config.frontTool === 'roller_intake') {
    const channelW = Math.min(0.54, spec.bodyW * 0.45) * S;
    const armX = (Math.min(0.54, spec.bodyW * 0.45) / 2 + 0.045) * S;
    const drumCadZ = config.topTool === 'catapult_launcher' ? spec.frontZ + 0.7 : spec.frontZ + 0.8;
    const drumZ = drumCadZ * S;
    const drumR = 0.118 * S;
    const drumFront = drumZ + drumR;
    const armInner = armX - 0.008;
    const armOuter = armX + 0.015;

    // Left and right solid cheek walls guiding balls straight into the drum mouth
    colliders.push(
      {
        minFwd: frontBulkhead,
        maxFwd: drumFront,
        minLat: armInner,
        maxLat: armOuter,
        role: 'tool_solid',
      },
      {
        minFwd: frontBulkhead,
        maxFwd: drumFront,
        minLat: -armOuter,
        maxLat: -armInner,
        role: 'tool_solid',
      },
      // Front squirrel-cage drum (solid when intake is off or bay is full)
      {
        minFwd: drumZ - drumR,
        maxFwd: drumFront,
        minLat: -armX,
        maxLat: armX,
        role: 'intake_drum',
      }
    );

    intakeMouth = {
      minFwd: frontBulkhead - 0.01,
      maxFwd: drumFront + 0.025,
      maxAbsLat: channelW / 2 + 0.018,
      drumFrontFwdM: drumFront,
    };
  } else if (config.frontTool === 'servo_claw') {
    const onLift = config.topTool === 'linear_slide_lift';
    const baseZ = (onLift ? spec.frontZ + 0.12 : spec.frontZ + 0.05) * S;
    const role: ColliderRole = state.liftLevel > 0 ? 'tool_lifted' : 'tool_solid';
    const gripFwdM = (onLift ? spec.frontZ + 0.72 : spec.frontZ + 0.65) * S;

    // Servo gearbox housing
    colliders.push({
      minFwd: frontBulkhead,
      maxFwd: baseZ + 0.27 * S,
      minLat: -0.15 * S,
      maxLat: 0.15 * S,
      role,
    });

    if (!state.clawClosed) {
      // Open jaws: splayed outer guard fingers let centered objects slide into the jaw pocket
      colliders.push(
        {
          minFwd: baseZ + 0.24 * S,
          maxFwd: baseZ + 0.68 * S,
          minLat: 0.062,
          maxLat: 0.098,
          role,
        },
        {
          minFwd: baseZ + 0.24 * S,
          maxFwd: baseZ + 0.68 * S,
          minLat: -0.098,
          maxLat: -0.062,
          role,
        }
      );
    } else if (!state.holding) {
      // Closed empty jaws form a solid front bumper
      colliders.push({
        minFwd: baseZ + 0.24 * S,
        maxFwd: baseZ + 0.68 * S,
        minLat: -0.052,
        maxLat: 0.052,
        role,
      });
    }

    clawPocket = {
      minFwd: baseZ + 0.08 * S,
      maxFwd: gripFwdM + 0.095,
      maxAbsLat: 0.072,
      gripFwdM,
    };
  } else if (config.frontTool === 'magnetic_picker') {
    const onLift = config.topTool === 'linear_slide_lift';
    const discFwdM = (onLift ? spec.frontZ + 0.48 : spec.frontZ + 0.45) * S;

    colliders.push({
      minFwd: frontBulkhead - 0.02,
      maxFwd: frontBulkhead + 0.04,
      minLat: -0.17 * S,
      maxLat: 0.17 * S,
      role: 'tool_solid',
    });

    magnetDisc = {
      discFwdM,
      discRadiusM: 0.045,
    };
  } else if (config.frontTool === 'pusher_plow') {
    const bladeHalfW = ((spec.bodyW + 0.34) / 2) * S;
    const wingThick = 0.07 * S;
    const bladeFront = (spec.frontZ + 0.27) * S;
    const wingBack = (spec.frontZ + 0.24) * S;
    const wingTip = (spec.frontZ + 0.8) * S;
    colliders.push(
      {
        minFwd: frontBulkhead,
        maxFwd: bladeFront,
        minLat: -bladeHalfW,
        maxLat: bladeHalfW,
        role: 'tool_solid',
      },
      {
        minFwd: wingBack,
        maxFwd: wingTip,
        minLat: bladeHalfW - wingThick,
        maxLat: bladeHalfW,
        role: 'tool_solid',
      },
      {
        minFwd: wingBack,
        maxFwd: wingTip,
        minLat: -bladeHalfW,
        maxLat: -(bladeHalfW - wingThick),
        role: 'tool_solid',
      }
    );
  }

  let catapultScoopFwdM: number | null = null;
  let catapultBasketHalfWM = 0;
  const topY = (spec.chassisY + spec.bodyH / 2) * S;
  const catapultScoopHeightM = topY - 0.055 * S + 0.14 * S;

  if (config.topTool === 'catapult_launcher') {
    catapultBasketHalfWM = (Math.max(0.92, Math.min(1.0, spec.bodyW * 0.82)) / 2) * S;
    catapultScoopFwdM = (-spec.bodyL / 2 - 0.22) * S;
    colliders.push({
      minFwd: (-spec.bodyL / 2 - 0.39) * S,
      maxFwd: -halfL,
      minLat: -catapultBasketHalfWM,
      maxLat: catapultBasketHalfWM,
      role: 'rear_scoop',
    });
  }

  let maxFwdM = 0;
  let maxBackM = 0;
  let maxHalfWidthM = 0;
  for (const box of colliders) {
    if (box.maxFwd > maxFwdM) maxFwdM = box.maxFwd;
    if (-box.minFwd > maxBackM) maxBackM = -box.minFwd;
    maxHalfWidthM = Math.max(maxHalfWidthM, Math.abs(box.minLat), Math.abs(box.maxLat));
  }

  return {
    colliders,
    maxFwdM,
    maxBackM,
    maxHalfWidthM,
    intakeMouth,
    clawPocket,
    magnetDisc,
    catapultScoopFwdM,
    catapultScoopHeightM,
    catapultBasketHalfWM,
  };
}

export interface SensorLocalOriginM {
  readonly fwdM: number;
  readonly latM: number;
  readonly heightM: number;
}

/**
 * Exact local meters coordinates matching the mounted ultrasonic transducer eyes
 * on the 3D CAD robot model across all 4 chassis and tool pairings.
 */
export function getDistanceSensorEyeLocalM(config: RobotConfig): SensorLocalOriginM {
  const S = ROBOT_CAD_SCALE_M;
  const spec = CHASSIS_SPECS_CAD[config.chassis];

  let posX = 0;
  let posY = spec.sensorY;
  let posZ = spec.sensorZ;
  let mastHeight = 0.07;
  let scale = 1;

  if (config.topTool === 'linear_slide_lift') {
    posX = -(spec.bodyW * 0.4);
    posZ = spec.bodyL / 2 - 0.16;
    mastHeight = 0.06;
  } else if (config.frontTool === 'magnetic_picker') {
    posX = -(spec.bodyW * 0.37);
    posZ = spec.bodyL / 2 - 0.13;
    mastHeight = 0.06;
  } else if (config.topTool === 'catapult_launcher') {
    posX = -(spec.bodyW / 2 - 0.065);
    posZ = spec.bodyL / 2 - 0.16;
    mastHeight = 0.06;
    scale = 0.68;
  }

  return {
    fwdM: (posZ + 0.132 * scale) * S,
    latM: posX * S,
    heightM: (posY + (0.06 + mastHeight) * scale) * S,
  };
}

/**
 * Local horizontal sampling point directly under/ahead of the optical RGB Color Sensor.
 */
export function getColorSensorSampleLocalM(config: RobotConfig): SensorLocalOriginM {
  const S = ROBOT_CAD_SCALE_M;
  const spec = CHASSIS_SPECS_CAD[config.chassis];

  let mountY = spec.chassisY + spec.bodyH * 0.24;
  let mountZ = spec.frontZ + 0.11;

  if (config.frontTool === 'roller_intake') {
    if (config.topTool === 'catapult_launcher') {
      mountY = 0.365 + 0.255;
      mountZ = spec.frontZ + 0.78;
    } else {
      mountY = spec.frontY + 0.36;
      mountZ = spec.frontZ + 0.68;
    }
  } else if (config.frontTool === 'magnetic_picker') {
    mountY = 0.215;
    mountZ = config.topTool === 'linear_slide_lift' ? spec.frontZ + 0.3 : spec.frontZ + 0.105;
  } else if (config.topTool === 'linear_slide_lift') {
    mountY = 0.465;
    mountZ = spec.frontZ + 0.19;
  } else if (config.frontTool === 'pusher_plow') {
    mountY = spec.chassisY + spec.bodyH * 0.29;
    mountZ = spec.frontZ + 0.16;
  } else if (config.frontTool === 'servo_claw') {
    mountY = spec.chassisY + spec.bodyH * 0.25;
    mountZ = spec.frontZ + 0.11;
  }

  return {
    fwdM: (mountZ + 0.12) * S,
    latM: 0,
    heightM: mountY * S,
  };
}

/**
 * Local horizontal position and IR diode lateral spacing matching the under-nose
 * 3-channel Line Follower bar.
 */
export function getLineFollowerLocalM(config: RobotConfig): {
  readonly fwdM: number;
  readonly channelOffsetM: number;
} {
  const S = ROBOT_CAD_SCALE_M;
  const spec = CHASSIS_SPECS_CAD[config.chassis];
  return {
    fwdM: (spec.bodyL / 2 - 0.08) * S,
    channelOffsetM: 0.13 * S,
  };
}
