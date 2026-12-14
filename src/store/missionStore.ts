import { create, type StoreApi, type UseBoundStore } from 'zustand';
import type { Locale } from '../i18n';
import { MISSION_CATALOG, getMissionById } from '../missions/missionCatalog';

export const COMPLETED_MISSIONS_STORAGE_KEY = 'duducode.completedMissions.v1';
export const MISSION_CODES_STORAGE_KEY = 'duducode.missionCodes.v1';

function loadCompletedMissionIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMPLETED_MISSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(MISSION_CATALOG.map((m) => m.id));
    return parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id));
  } catch {
    return [];
  }
}

function saveCompletedMissionIds(ids: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMPLETED_MISSIONS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function loadMissionCodes(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MISSION_CODES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const validIds = new Set(MISSION_CATALOG.map((m) => m.id));
    const out: Record<string, string> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (validIds.has(key) && typeof val === 'string') {
        out[key] = val;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function saveMissionCodes(codes: Readonly<Record<string, string>>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MISSION_CODES_STORAGE_KEY, JSON.stringify(codes));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export interface MissionState {
  activeMissionId: string;
  completedMissionIds: readonly string[];
  missionCodes: Readonly<Record<string, string>>;

  selectMission: (id: string) => void;
  selectPrevMission: () => void;
  selectNextMission: () => void;
  setMissionCode: (missionId: string, code: string) => void;
  loadStarterCode: (missionId: string, locale: Locale) => void;
  markMissionCompleted: (missionId: string) => void;
}

const globalMissionHost = globalThis as typeof globalThis & {
  __duducodeMissionStore__?: UseBoundStore<StoreApi<MissionState>>;
};

function createMissionStore(): UseBoundStore<StoreApi<MissionState>> {
  return create<MissionState>((set, get) => ({
    activeMissionId: MISSION_CATALOG[0].id,
    completedMissionIds: loadCompletedMissionIds(),
    missionCodes: loadMissionCodes(),

    selectMission: (id) => {
      const target = getMissionById(id);
      set({ activeMissionId: target.id });
    },

    selectPrevMission: () => {
      const idx = MISSION_CATALOG.findIndex((m) => m.id === get().activeMissionId);
      const prevIdx = (idx - 1 + MISSION_CATALOG.length) % MISSION_CATALOG.length;
      set({ activeMissionId: MISSION_CATALOG[prevIdx].id });
    },

    selectNextMission: () => {
      const idx = MISSION_CATALOG.findIndex((m) => m.id === get().activeMissionId);
      const nextIdx = (idx + 1) % MISSION_CATALOG.length;
      set({ activeMissionId: MISSION_CATALOG[nextIdx].id });
    },

    setMissionCode: (missionId, code) => {
      const state = get();
      const nextCodes = { ...state.missionCodes, [missionId]: code };
      saveMissionCodes(nextCodes);
      set({ missionCodes: nextCodes });
    },

    loadStarterCode: (missionId, locale) => {
      const state = get();
      const mission = getMissionById(missionId);
      const nextCodes = { ...state.missionCodes, [mission.id]: mission.starterCode[locale] };
      saveMissionCodes(nextCodes);
      set({ missionCodes: nextCodes });
    },

    markMissionCompleted: (missionId) => {
      const state = get();
      if (state.completedMissionIds.includes(missionId)) return;
      const next = [...state.completedMissionIds, missionId];
      saveCompletedMissionIds(next);
      set({ completedMissionIds: next });
    },
  }));
}

export const useMissionStore: UseBoundStore<StoreApi<MissionState>> =
  globalMissionHost.__duducodeMissionStore__ ??
  (globalMissionHost.__duducodeMissionStore__ = createMissionStore());
