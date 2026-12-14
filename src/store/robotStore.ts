import { create, type StoreApi, type UseBoundStore } from 'zustand';
import {
  CHASSIS_IDS,
  DRIVETRAIN_IDS,
  FRONT_TOOL_IDS,
  TOP_TOOL_IDS,
  computeRobotStats,
  DEFAULT_ROBOT_CONFIG,
  PART_SLOTS,
  resolveFrontToolSelection,
  resolveTopToolSelection,
  validateManipulatorPairing,
  type ChassisId,
  type DrivetrainId,
  type FrontToolId,
  type PartId,
  type PartSlot,
  type RobotConfig,
  type RobotStats,
  type SensorId,
  type TopToolId,
} from '../engine/robotCatalog';
import { CATEGORY_COLORS } from '../engine/types';
import { playSynthCue } from '../utils/audioCue';
import { useStudioStore } from './studioStore';

const ROBOT_CONFIG_STORAGE_KEY = 'duducode.robotConfig.v1';

function loadInitialRobotConfig(): RobotConfig {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_ROBOT_CONFIG,
      sensors: { ...DEFAULT_ROBOT_CONFIG.sensors },
    };
  }
  try {
    const raw = window.localStorage.getItem(ROBOT_CONFIG_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_ROBOT_CONFIG,
        sensors: { ...DEFAULT_ROBOT_CONFIG.sensors },
      };
    }
    const parsed = JSON.parse(raw) as Partial<RobotConfig>;
    const chassis = CHASSIS_IDS.includes(parsed.chassis as ChassisId)
      ? (parsed.chassis as ChassisId)
      : DEFAULT_ROBOT_CONFIG.chassis;
    const drivetrain = DRIVETRAIN_IDS.includes(parsed.drivetrain as DrivetrainId)
      ? (parsed.drivetrain as DrivetrainId)
      : DEFAULT_ROBOT_CONFIG.drivetrain;
    const frontTool =
      parsed.frontTool === 'none' || FRONT_TOOL_IDS.includes(parsed.frontTool as FrontToolId)
        ? (parsed.frontTool as FrontToolId | 'none')
        : DEFAULT_ROBOT_CONFIG.frontTool;
    const topTool =
      parsed.topTool === 'none' || TOP_TOOL_IDS.includes(parsed.topTool as TopToolId)
        ? (parsed.topTool as TopToolId | 'none')
        : DEFAULT_ROBOT_CONFIG.topTool;
    const sensors = {
      distance: Boolean(parsed.sensors?.distance),
      color: Boolean(parsed.sensors?.color),
      lineFollower: Boolean(parsed.sensors?.lineFollower),
      gps: Boolean(parsed.sensors?.gps),
    };
    const candidate: RobotConfig = { chassis, drivetrain, frontTool, topTool, sensors };
    if (!validateManipulatorPairing(candidate).valid) {
      return { ...candidate, topTool: 'none' };
    }
    return candidate;
  } catch {
    return {
      ...DEFAULT_ROBOT_CONFIG,
      sensors: { ...DEFAULT_ROBOT_CONFIG.sensors },
    };
  }
}

function saveRobotConfig(config: RobotConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ROBOT_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export const BASE_CAD_CONFIG: RobotConfig = DEFAULT_ROBOT_CONFIG;

export const SLOT_COLORS: Record<PartSlot, string> = {
  chassis: '#0F766E',
  drivetrain: CATEGORY_COLORS.movement,
  manipulator: '#EA580C',
  sensor: CATEGORY_COLORS.sensor,
};

export const SLOT_BEVELS: Record<PartSlot, string> = {
  chassis: '#115E59',
  drivetrain: '#1D4ED8',
  manipulator: '#C2410C',
  sensor: '#5B21B6',
};

export const SLOT_PASTELS: Record<
  PartSlot,
  { readonly bg: string; readonly border: string; readonly text: string }
> = {
  chassis: { bg: '#E6F7F5', border: '#5EEAD4', text: '#0F766E' },
  drivetrain: { bg: '#EFF6FF', border: '#93C5FD', text: '#1D4ED8' },
  manipulator: { bg: '#FFF7ED', border: '#FDBA74', text: '#C2410C' },
  sensor: { bg: '#F5F3FF', border: '#C4B5FD', text: '#6D28D9' },
};

export interface SnapEvent {
  readonly seq: number;
  readonly slot: PartSlot | 'all';
  readonly color: string;
  readonly partId: PartId | null;
}

export interface PairingNotice {
  readonly seq: number;
  readonly kind: 'auto_paired' | 'cleared_top';
  readonly frontTool: FrontToolId | 'none';
  readonly topTool: TopToolId | 'none';
}

function triggerHardwareFeedback(kind: 'snap' | 'preset', color: string): void {
  const { soundEnabled, visualFirstMode, emitVisualCue } = useStudioStore.getState();
  const showVisual = visualFirstMode || !soundEnabled;
  playSynthCue(kind, soundEnabled, showVisual);
  emitVisualCue(color);
}

export interface RobotState {
  config: RobotConfig;
  stats: RobotStats;
  slotVersions: Record<PartSlot, number>;
  lastSnapEvent: SnapEvent | null;
  pairingNotice: PairingNotice | null;
  setChassis: (id: ChassisId) => void;
  setDrivetrain: (id: DrivetrainId) => void;
  setFrontTool: (id: FrontToolId | 'none') => void;
  setTopTool: (id: TopToolId | 'none') => void;
  toggleSensor: (id: SensorId) => void;
  applyConfig: (config: RobotConfig) => void;
  clearPairingNotice: () => void;
  resetBuild: () => void;
}

const globalStoreHost = globalThis as typeof globalThis & {
  __duducodeRobotStore__?: UseBoundStore<StoreApi<RobotState>>;
};

function createRobotStore(): UseBoundStore<StoreApi<RobotState>> {
  const initialConfig = loadInitialRobotConfig();
  return create<RobotState>((set, get) => ({
  config: initialConfig,
  stats: computeRobotStats(initialConfig),
  slotVersions: { chassis: 0, drivetrain: 0, manipulator: 0, sensor: 0 },
  lastSnapEvent: null,
  pairingNotice: null,

  setChassis: (id) => {
    const state = get();
    if (state.config.chassis === id) return;
    const nextConfig: RobotConfig = { ...state.config, chassis: id };
    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;

    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: {
        ...state.slotVersions,
        chassis: state.slotVersions.chassis + 1,
      },
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'chassis',
        color: SLOT_COLORS.chassis,
        partId: id,
      },
    });
    saveRobotConfig(nextConfig);
    triggerHardwareFeedback('snap', SLOT_COLORS.chassis);
  },

  setDrivetrain: (id) => {
    const state = get();
    if (state.config.drivetrain === id) return;
    const nextConfig: RobotConfig = { ...state.config, drivetrain: id };
    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;

    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: {
        ...state.slotVersions,
        drivetrain: state.slotVersions.drivetrain + 1,
      },
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'drivetrain',
        color: SLOT_COLORS.drivetrain,
        partId: id,
      },
    });
    saveRobotConfig(nextConfig);
    triggerHardwareFeedback('snap', SLOT_COLORS.drivetrain);
  },

  setFrontTool: (id) => {
    const state = get();
    if (state.config.frontTool === id) return;
    const { config: nextConfig, clearedTop } = resolveFrontToolSelection(state.config, id);
    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;
    const nextNoticeSeq = (state.pairingNotice?.seq ?? 0) + 1;

    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: {
        ...state.slotVersions,
        manipulator: state.slotVersions.manipulator + 1,
      },
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'manipulator',
        color: SLOT_COLORS.manipulator,
        partId: id === 'none' ? null : id,
      },
      pairingNotice: clearedTop
        ? {
            seq: nextNoticeSeq,
            kind: 'cleared_top',
            frontTool: nextConfig.frontTool,
            topTool: clearedTop,
          }
        : null,
    });
    saveRobotConfig(nextConfig);
    triggerHardwareFeedback('snap', SLOT_COLORS.manipulator);
  },

  setTopTool: (id) => {
    const state = get();
    if (state.config.topTool === id) return;
    const { config: nextConfig, autoPairedFront } = resolveTopToolSelection(state.config, id);
    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;
    const nextNoticeSeq = (state.pairingNotice?.seq ?? 0) + 1;

    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: {
        ...state.slotVersions,
        manipulator: state.slotVersions.manipulator + 1,
      },
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'manipulator',
        color: SLOT_COLORS.manipulator,
        partId: id === 'none' ? null : id,
      },
      pairingNotice: autoPairedFront
        ? {
            seq: nextNoticeSeq,
            kind: 'auto_paired',
            frontTool: autoPairedFront,
            topTool: id,
          }
        : null,
    });
    saveRobotConfig(nextConfig);
    triggerHardwareFeedback('snap', SLOT_COLORS.manipulator);
  },

  toggleSensor: (id) => {
    const state = get();
    const nextEnabled = !state.config.sensors[id];
    const nextConfig: RobotConfig = {
      ...state.config,
      sensors: {
        ...state.config.sensors,
        [id]: nextEnabled,
      },
    };
    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;

    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: {
        ...state.slotVersions,
        sensor: state.slotVersions.sensor + 1,
      },
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'sensor',
        color: SLOT_COLORS.sensor,
        partId: nextEnabled ? id : null,
      },
    });
    saveRobotConfig(nextConfig);
    triggerHardwareFeedback('snap', SLOT_COLORS.sensor);
  },

  clearPairingNotice: () => set({ pairingNotice: null }),

  applyConfig: (incoming) => {
    const state = get();
    const chassis = CHASSIS_IDS.includes(incoming.chassis)
      ? incoming.chassis
      : DEFAULT_ROBOT_CONFIG.chassis;
    const drivetrain = DRIVETRAIN_IDS.includes(incoming.drivetrain)
      ? incoming.drivetrain
      : DEFAULT_ROBOT_CONFIG.drivetrain;
    const frontTool =
      incoming.frontTool === 'none' || FRONT_TOOL_IDS.includes(incoming.frontTool)
        ? incoming.frontTool
        : 'none';
    const topTool =
      incoming.topTool === 'none' || TOP_TOOL_IDS.includes(incoming.topTool)
        ? incoming.topTool
        : 'none';
    const sensors = {
      distance: Boolean(incoming.sensors.distance),
      color: Boolean(incoming.sensors.color),
      lineFollower: Boolean(incoming.sensors.lineFollower),
      gps: Boolean(incoming.sensors.gps),
    };
    let nextConfig: RobotConfig = { chassis, drivetrain, frontTool, topTool, sensors };
    if (!validateManipulatorPairing(nextConfig).valid) {
      nextConfig = { ...nextConfig, topTool: 'none' };
    }

    const nextVersions = { ...state.slotVersions };
    const changed = {
      chassis: state.config.chassis !== nextConfig.chassis,
      drivetrain: state.config.drivetrain !== nextConfig.drivetrain,
      manipulator:
        state.config.frontTool !== nextConfig.frontTool ||
        state.config.topTool !== nextConfig.topTool,
      sensor:
        state.config.sensors.distance !== nextConfig.sensors.distance ||
        state.config.sensors.color !== nextConfig.sensors.color ||
        state.config.sensors.lineFollower !== nextConfig.sensors.lineFollower ||
        state.config.sensors.gps !== nextConfig.sensors.gps,
    };

    let anyChanged = false;
    for (const slot of PART_SLOTS) {
      if (changed[slot]) {
        nextVersions[slot] += 1;
        anyChanged = true;
      }
    }
    if (!anyChanged) {
      for (const slot of PART_SLOTS) {
        nextVersions[slot] += 1;
      }
    }

    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;
    const accentColor = '#0F766E';
    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: nextVersions,
      pairingNotice: null,
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'all',
        color: accentColor,
        partId: null,
      },
    });
    saveRobotConfig(nextConfig);
    triggerHardwareFeedback('preset', accentColor);
  },

  resetBuild: () => {
    const state = get();
    const nextConfig: RobotConfig = {
      ...DEFAULT_ROBOT_CONFIG,
      sensors: { ...DEFAULT_ROBOT_CONFIG.sensors },
    };
    const nextVersions = { ...state.slotVersions };

    const changed = {
      chassis: state.config.chassis !== nextConfig.chassis,
      drivetrain: state.config.drivetrain !== nextConfig.drivetrain,
      manipulator:
        state.config.frontTool !== nextConfig.frontTool ||
        state.config.topTool !== nextConfig.topTool,
      sensor:
        state.config.sensors.distance !== nextConfig.sensors.distance ||
        state.config.sensors.color !== nextConfig.sensors.color ||
        state.config.sensors.lineFollower !== nextConfig.sensors.lineFollower ||
        state.config.sensors.gps !== nextConfig.sensors.gps,
    };

    let anyChanged = false;
    for (const slot of PART_SLOTS) {
      if (changed[slot]) {
        nextVersions[slot] += 1;
        anyChanged = true;
      }
    }
    if (!anyChanged) {
      for (const slot of PART_SLOTS) {
        nextVersions[slot] += 1;
      }
    }

    const nextSeq = (state.lastSnapEvent?.seq ?? 0) + 1;
    const accentColor = '#0F766E';

    set({
      config: nextConfig,
      stats: computeRobotStats(nextConfig),
      slotVersions: nextVersions,
      pairingNotice: null,
      lastSnapEvent: {
        seq: nextSeq,
        slot: 'all',
        color: accentColor,
        partId: null,
      },
    });
    saveRobotConfig(nextConfig);

    triggerHardwareFeedback('preset', accentColor);
  },
}));
}

export const useRobotStore: UseBoundStore<StoreApi<RobotState>> =
  globalStoreHost.__duducodeRobotStore__ ??
  (globalStoreHost.__duducodeRobotStore__ = createRobotStore());
