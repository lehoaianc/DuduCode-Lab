import type { FieldLayout } from '../arena/fieldTypes';
import type {
  ArenaObjectKind,
  DrivetrainId,
  FrontToolId,
  PartId,
  RobotConfig,
  SensorColor,
  SensorId,
  TopToolId,
} from '../engine';

export type MissionDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface LocalizedText {
  readonly en: string;
  readonly vi: string;
}

export interface MissionHardwareRequirement {
  readonly drivetrain?: readonly DrivetrainId[];
  readonly frontTool?: FrontToolId;
  readonly topTool?: TopToolId;
  readonly sensors?: readonly SensorId[];
  readonly minPushPower?: number;
}

export type MissionObjectiveCondition =
  | {
      readonly kind: 'robot_in_pad';
      readonly padId: string;
      readonly requireStopped?: boolean;
    }
  | {
      readonly kind: 'robot_visited_pad';
      readonly padId: string;
    }
  | {
      readonly kind: 'objects_in_pad';
      readonly padId: string;
      readonly objectIds?: readonly string[];
      readonly objectKind?: ArenaObjectKind;
      readonly color?: Exclude<SensorColor, 'none'>;
      readonly minCount: number;
    }
  | {
      readonly kind: 'objects_in_goal';
      readonly goalId: string;
      readonly color?: Exclude<SensorColor, 'none'>;
      readonly minCount: number;
    };

export interface MissionObjectiveSpec {
  readonly id: string;
  readonly label: LocalizedText;
  readonly condition: MissionObjectiveCondition;
}

export interface MissionDefinition {
  readonly id: string;
  readonly code: string;
  readonly difficulty: MissionDifficulty;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly brief: LocalizedText;
  readonly hint: LocalizedText;
  readonly featuredParts: readonly PartId[];
  readonly requirements: MissionHardwareRequirement;
  readonly recommendedConfig: RobotConfig;
  readonly layout: FieldLayout;
  readonly objectives: readonly MissionObjectiveSpec[];
  readonly starterCode: LocalizedText;
}

export interface MissionObjectiveState {
  readonly id: string;
  readonly label: LocalizedText;
  readonly completed: boolean;
  readonly current: number;
  readonly target: number;
}

export interface MissionEvaluationResult {
  readonly objectives: readonly MissionObjectiveState[];
  readonly allComplete: boolean;
  readonly completedCount: number;
  readonly totalCount: number;
}

export interface MissionProgressTracker {
  readonly visitedPadIds: Set<string>;
}

export interface HardwareReadinessResult {
  readonly ready: boolean;
  readonly missingPartIds: readonly PartId[];
  readonly missingDrivetrain: boolean;
  readonly missingFrontTool: boolean;
  readonly missingTopTool: boolean;
  readonly missingSensors: readonly SensorId[];
  readonly insufficientPushPower: boolean;
}
