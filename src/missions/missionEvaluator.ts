import type { FieldElement } from '../arena/fieldTypes';
import {
  PART_CATALOG,
  computeRobotStats,
  type PartId,
  type Physics2DWorld,
  type RobotConfig,
  type SensorId,
} from '../engine';
import type {
  HardwareReadinessResult,
  MissionDefinition,
  MissionEvaluationResult,
  MissionObjectiveState,
  MissionProgressTracker,
} from './missionTypes';

const PAD_TOLERANCE_M = 0.06;

export function createMissionTracker(): MissionProgressTracker {
  return {
    visitedPadIds: new Set<string>(),
  };
}

function isPointInsidePad(px: number, py: number, pad: FieldElement, padMarginM = PAD_TOLERANCE_M): boolean {
  const halfW = pad.widthM / 2 + padMarginM;
  const halfH = pad.heightM / 2 + padMarginM;
  return px >= pad.x - halfW && px <= pad.x + halfW && py >= pad.y - halfH && py <= pad.y + halfH;
}

export function evaluateHardwareReadiness(
  config: RobotConfig,
  mission: MissionDefinition
): HardwareReadinessResult {
  const { requirements, recommendedConfig } = mission;
  const missingPartIds: PartId[] = [];
  const pushMissing = (id: PartId) => {
    if (!missingPartIds.includes(id)) {
      missingPartIds.push(id);
    }
  };

  const missingDrivetrain =
    Boolean(requirements.drivetrain && requirements.drivetrain.length > 0) &&
    !requirements.drivetrain!.includes(config.drivetrain);
  if (missingDrivetrain) {
    pushMissing(recommendedConfig.drivetrain);
  }

  const missingFrontTool =
    Boolean(requirements.frontTool) && config.frontTool !== requirements.frontTool;
  if (missingFrontTool && requirements.frontTool) {
    pushMissing(requirements.frontTool);
  }

  const missingTopTool =
    Boolean(requirements.topTool) && config.topTool !== requirements.topTool;
  if (missingTopTool && requirements.topTool) {
    pushMissing(requirements.topTool);
  }

  const missingSensors: SensorId[] = [];
  for (const sensorId of requirements.sensors ?? []) {
    if (!config.sensors[sensorId]) {
      missingSensors.push(sensorId);
      pushMissing(sensorId);
    }
  }

  const stats = computeRobotStats(config);
  const insufficientPushPower =
    requirements.minPushPower !== undefined && stats.pushPower < requirements.minPushPower;
  if (insufficientPushPower && !missingDrivetrain && !missingFrontTool) {
    const recChassis = recommendedConfig.chassis;
    if (PART_CATALOG[config.chassis].pushPower < PART_CATALOG[recChassis].pushPower) {
      pushMissing(recChassis);
    }
  }

  return {
    ready:
      !missingDrivetrain &&
      !missingFrontTool &&
      !missingTopTool &&
      missingSensors.length === 0 &&
      !insufficientPushPower,
    missingPartIds,
    missingDrivetrain,
    missingFrontTool,
    missingTopTool,
    missingSensors,
    insufficientPushPower,
  };
}

export function buildMissionRecommendedConfig(
  currentConfig: RobotConfig,
  mission: MissionDefinition
): RobotConfig {
  const { recommendedConfig, requirements } = mission;
  const currentChassisOk =
    requirements.minPushPower === undefined ||
    PART_CATALOG[currentConfig.chassis].pushPower >=
      PART_CATALOG[recommendedConfig.chassis].pushPower;

  return {
    chassis: currentChassisOk ? currentConfig.chassis : recommendedConfig.chassis,
    drivetrain: recommendedConfig.drivetrain,
    frontTool: recommendedConfig.frontTool,
    topTool: recommendedConfig.topTool,
    sensors: { ...recommendedConfig.sensors },
  };
}

export function evaluateMissionProgress(
  mission: MissionDefinition,
  world: Physics2DWorld,
  tracker: MissionProgressTracker,
  options: { readonly isSettled?: boolean } = {}
): MissionEvaluationResult {
  const snap = world.getRobotSnapshot();
  const objects = world.getObjects();
  const elementById = new Map(mission.layout.elements.map((el) => [el.id, el]));

  const objectives: MissionObjectiveState[] = mission.objectives.map((spec) => {
    const cond = spec.condition;

    switch (cond.kind) {
      case 'robot_in_pad': {
        const pad = elementById.get(cond.padId);
        if (!pad) {
          return { id: spec.id, label: spec.label, completed: false, current: 0, target: 1 };
        }
        const inside = isPointInsidePad(snap.x, snap.y, pad);
        const stoppedOk =
          cond.requireStopped === false ||
          snap.speedMps <= 0.08 ||
          Boolean(options.isSettled);
        const done = inside && stoppedOk;
        return {
          id: spec.id,
          label: spec.label,
          completed: done,
          current: done ? 1 : 0,
          target: 1,
        };
      }

      case 'robot_visited_pad': {
        const pad = elementById.get(cond.padId);
        if (pad && isPointInsidePad(snap.x, snap.y, pad)) {
          tracker.visitedPadIds.add(cond.padId);
        }
        const done = tracker.visitedPadIds.has(cond.padId);
        return {
          id: spec.id,
          label: spec.label,
          completed: done,
          current: done ? 1 : 0,
          target: 1,
        };
      }

      case 'objects_in_pad': {
        const pad = elementById.get(cond.padId);
        if (!pad) {
          return {
            id: spec.id,
            label: spec.label,
            completed: false,
            current: 0,
            target: cond.minCount,
          };
        }
        let count = 0;
        for (const obj of objects) {
          if (obj.held || obj.collected || obj.inFlight) continue;
          if (cond.objectIds && !cond.objectIds.includes(obj.id)) continue;
          if (cond.objectKind && obj.kind !== cond.objectKind) continue;
          if (cond.color && obj.color !== cond.color) continue;
          if (isPointInsidePad(obj.x, obj.y, pad)) {
            count += 1;
          }
        }
        return {
          id: spec.id,
          label: spec.label,
          completed: count >= cond.minCount,
          current: Math.min(count, cond.minCount),
          target: cond.minCount,
        };
      }

      case 'objects_in_goal': {
        const goal = elementById.get(cond.goalId);
        if (!goal) {
          return {
            id: spec.id,
            label: spec.label,
            completed: false,
            current: 0,
            target: cond.minCount,
          };
        }
        let count = 0;
        for (const obj of objects) {
          if (obj.held || obj.collected || obj.inFlight) continue;
          if (cond.color && obj.color !== cond.color) continue;
          if (goal.type === 'elevated_goal') {
            if (obj.scoredGoalId === goal.id) {
              count += 1;
            }
          } else if (goal.type === 'catapult_basket') {
            if (obj.scoredGoalId === goal.id || obj.containedBasketId === goal.id) {
              count += 1;
            }
          }
        }
        return {
          id: spec.id,
          label: spec.label,
          completed: count >= cond.minCount,
          current: Math.min(count, cond.minCount),
          target: cond.minCount,
        };
      }
    }
  });

  const completedCount = objectives.filter((o) => o.completed).length;
  return {
    objectives,
    allComplete: objectives.length > 0 && completedCount === objectives.length,
    completedCount,
    totalCount: objectives.length,
  };
}
