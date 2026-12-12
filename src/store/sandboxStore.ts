import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { DEFAULT_ROBOT_CONFIG } from '../engine/robotCatalog';
import {
  DEFAULT_ROBOT_START_POSE,
  FIELD_ELEMENT_CATALOG,
  clampFieldCoord,
  createEmptyFieldLayout,
  createFieldElement,
  snapAngleRad,
  snapCoordinate,
  type ElementColor,
  type FieldElement,
  type FieldElementType,
  type FieldLayout,
} from '../arena/fieldTypes';
import {
  MAX_STACK_DEPTH,
  MAX_STACK_HEIGHT_M,
  evaluatePlacement,
  evaluateRobotPose,
  findNearestValidDuplicateSpot,
  getElementPhysicalHeightM,
  getStackedDescendants,
  settleElementsAfterRemoval,
} from '../arena/fieldPlacement';
import { generateStarterCode } from '../editor/commandCatalog';
import { useRobotStore } from './robotStore';

export type SimSpeedMultiplier = 0.5 | 1 | 2;

export interface ConsoleLogEntry {
  readonly id: number;
  readonly line: number | null;
  readonly text: string;
}

export interface SandboxState {
  layout: FieldLayout;
  selectedElementId: string | null;
  robotSelected: boolean;
  placementTool: FieldElementType | null;
  placementColor: ElementColor;
  placementTier: 1 | 2;
  placementRotationRad: number;
  snapToGrid: boolean;
  showTrail: boolean;
  code: string;
  codeDirty: boolean;
  speedMultiplier: SimSpeedMultiplier;
  consoleLogs: readonly ConsoleLogEntry[];

  addElement: (
    type: FieldElementType,
    x: number,
    y: number,
    overrides?: Partial<Omit<FieldElement, 'id' | 'type'>>,
    options?: { readonly skipSnap?: boolean }
  ) => FieldElement | null;
  updateElement: (id: string, patch: Partial<Omit<FieldElement, 'id' | 'type'>>) => boolean;
  removeElement: (id: string) => void;
  duplicateElement: (id: string) => FieldElement | null;
  clearElements: () => void;
  setRobotStartPose: (x: number, y: number, headingRad?: number) => boolean;
  resetRobotStartPose: () => void;
  selectElement: (id: string | null) => void;
  selectRobot: (selected?: boolean) => void;
  clearSelection: () => void;
  setPlacementTool: (tool: FieldElementType | null) => void;
  setPlacementColor: (color: ElementColor) => void;
  setPlacementTier: (tier: 1 | 2) => void;
  rotatePlacement: (deltaDeg?: number) => void;
  toggleSnapToGrid: () => void;
  toggleShowTrail: () => void;
  setCode: (code: string, markDirty?: boolean) => void;
  setSpeedMultiplier: (speed: SimSpeedMultiplier) => void;
  appendConsoleLog: (text: string, line?: number | null) => void;
  clearConsoleLogs: () => void;
  loadLayout: (layout: FieldLayout) => void;
}

let consoleSeq = 0;

const globalSandboxHost = globalThis as typeof globalThis & {
  __duducodeSandboxStore__?: UseBoundStore<StoreApi<SandboxState>>;
};

function createSandboxStore(): UseBoundStore<StoreApi<SandboxState>> {
  return create<SandboxState>((set, get) => ({
  layout: createEmptyFieldLayout(),
  selectedElementId: null,
  robotSelected: false,
  placementTool: null,
  placementColor: 'red',
  placementTier: 1,
  placementRotationRad: 0,
  snapToGrid: false,
  showTrail: true,
  code: generateStarterCode(DEFAULT_ROBOT_CONFIG, 'en'),
  codeDirty: false,
  speedMultiplier: 1,
  consoleLogs: [],

  addElement: (type, x, y, overrides = {}, options = {}) => {
    const state = get();
    const robotConfig = useRobotStore.getState().config;
    const snappedX = options.skipSnap ? Math.round(x * 1000) / 1000 : snapCoordinate(x, state.snapToGrid);
    const snappedY = options.skipSnap ? Math.round(y * 1000) / 1000 : snapCoordinate(y, state.snapToGrid);
    const meta = FIELD_ELEMENT_CATALOG[type];

    const tier = overrides.tier ?? (meta.supportsTier ? state.placementTier : meta.defaultTier);
    const rotationRad =
      overrides.rotationRad ?? (meta.supportsRotation ? state.placementRotationRad : 0);
    const widthM = overrides.widthM ?? meta.defaultWidthM;
    const heightM = overrides.heightM ?? meta.defaultHeightM;
    const radiusM = overrides.radiusM ?? meta.defaultRadiusM;

    const evalRes = evaluatePlacement(
      {
        type,
        x: snappedX,
        y: snappedY,
        rotationRad,
        tier,
        widthM,
        heightM,
        radiusM,
      },
      state.layout,
      robotConfig
    );

    if (!evalRes.valid) {
      return null;
    }

    const el = createFieldElement(type, evalRes.x, evalRes.y, {
      color: overrides.color ?? (meta.supportsColor ? state.placementColor : meta.defaultColor),
      tier,
      rotationRad,
      widthM,
      heightM,
      radiusM,
      ...overrides,
      x: evalRes.x,
      y: evalRes.y,
      baseY: overrides.baseY ?? evalRes.baseY,
      supportId: overrides.supportId ?? evalRes.supportId,
    });

    set({
      layout: {
        ...state.layout,
        elements: [...state.layout.elements, el],
      },
      selectedElementId: el.id,
      robotSelected: false,
    });
    return el;
  },

  updateElement: (id, patch) => {
    const state = get();
    const robotConfig = useRobotStore.getState().config;
    const source = state.layout.elements.find((e) => e.id === id);
    if (!source) return false;

    const meta = FIELD_ELEMENT_CATALOG[source.type];
    const isSpatial =
      patch.x !== undefined || patch.y !== undefined || patch.rotationRad !== undefined;

    if (!isSpatial) {
      const descendantIds = new Set(getStackedDescendants(state.layout.elements, id));
      let dBaseY = 0;
      if (
        source.type === 'elevated_goal' &&
        patch.tier !== undefined &&
        patch.tier !== source.tier
      ) {
        const oldTop = source.tier === 2 ? 0.34 : 0.18;
        const newTop = patch.tier === 2 ? 0.34 : 0.18;
        dBaseY = newTop - oldTop;
      }

      const elements = state.layout.elements.map((el) => {
        if (el.id === id) {
          return { ...el, ...patch };
        }
        if (dBaseY !== 0 && descendantIds.has(el.id)) {
          return {
            ...el,
            baseY: Math.round(((el.baseY ?? 0) + dBaseY) * 10000) / 10000,
          };
        }
        return el;
      });
      set({ layout: { ...state.layout, elements } });
      return true;
    }

    const margin = Math.max(source.radiusM, 0.05);
    const candX =
      patch.x !== undefined ? clampFieldCoord(patch.x, margin, state.layout.widthM) : source.x;
    const candY =
      patch.y !== undefined ? clampFieldCoord(patch.y, margin, state.layout.heightM) : source.y;
    const candRot = meta.supportsRotation ? (patch.rotationRad ?? source.rotationRad) : 0;

    const descendantIds = getStackedDescendants(state.layout.elements, id);
    const descendantSet = new Set(descendantIds);
    const evalRes = evaluatePlacement(
      {
        type: source.type,
        x: candX,
        y: candY,
        rotationRad: candRot,
        tier: patch.tier ?? source.tier,
        widthM: patch.widthM ?? source.widthM,
        heightM: patch.heightM ?? source.heightM,
        radiusM: patch.radiusM ?? source.radiusM,
      },
      state.layout,
      robotConfig,
      { ignoreIds: [id, ...descendantIds] }
    );

    if (!evalRes.valid) {
      return false;
    }

    const dx = evalRes.x - source.x;
    const dy = evalRes.y - source.y;
    const dBaseY = evalRes.baseY - (source.baseY ?? 0);

    // Ensure any stacked children also stay within stack depth, height limit, & field bounds
    if (descendantIds.length > 0) {
      const relDepthById = new Map<string, number>([[id, 0]]);
      const queue = [id];
      let maxChildRelDepth = 0;
      while (queue.length > 0) {
        const curId = queue.shift()!;
        const curDepth = relDepthById.get(curId) ?? 0;
        for (const el of state.layout.elements) {
          if (el.supportId === curId && !relDepthById.has(el.id)) {
            const childDepth = curDepth + 1;
            relDepthById.set(el.id, childDepth);
            if (childDepth > maxChildRelDepth) maxChildRelDepth = childDepth;
            queue.push(el.id);
          }
        }
      }
      if (evalRes.stackDepth + maxChildRelDepth > MAX_STACK_DEPTH) {
        return false;
      }
    }

    for (const child of state.layout.elements) {
      if (!descendantSet.has(child.id)) continue;
      const nextChildBaseY = (child.baseY ?? 0) + dBaseY;
      const childTop = nextChildBaseY + getElementPhysicalHeightM(child);
      if (childTop > MAX_STACK_HEIGHT_M + 0.005) {
        return false;
      }
      const nextChildX = child.x + dx;
      const nextChildY = child.y + dy;
      if (
        nextChildX < child.radiusM ||
        nextChildX > state.layout.widthM - child.radiusM ||
        nextChildY < child.radiusM ||
        nextChildY > state.layout.heightM - child.radiusM
      ) {
        return false;
      }
    }

    const elements = state.layout.elements.map((el) => {
      if (el.id === id) {
        return {
          ...el,
          ...patch,
          x: evalRes.x,
          y: evalRes.y,
          baseY: evalRes.baseY,
          supportId: evalRes.supportId,
          rotationRad: candRot,
        };
      }
      if (descendantSet.has(el.id)) {
        return {
          ...el,
          x: Math.round((el.x + dx) * 10000) / 10000,
          y: Math.round((el.y + dy) * 10000) / 10000,
          baseY: Math.round(((el.baseY ?? 0) + dBaseY) * 10000) / 10000,
        };
      }
      return el;
    });

    set({
      layout: {
        ...state.layout,
        elements,
      },
    });
    return true;
  },

  removeElement: (id) => {
    const state = get();
    const settled = settleElementsAfterRemoval(state.layout.elements, id);
    set({
      layout: {
        ...state.layout,
        elements: settled,
      },
      selectedElementId: state.selectedElementId === id ? null : state.selectedElementId,
    });
  },

  duplicateElement: (id) => {
    const state = get();
    const robotConfig = useRobotStore.getState().config;
    const source = state.layout.elements.find((el) => el.id === id);
    if (!source) return null;

    const spot = findNearestValidDuplicateSpot(source, state.layout, robotConfig, state.snapToGrid);
    if (!spot) return null;

    const copy = createFieldElement(source.type, spot.x, spot.y, {
      rotationRad: source.rotationRad,
      color: source.color,
      tier: source.tier,
      widthM: source.widthM,
      heightM: source.heightM,
      radiusM: source.radiusM,
      baseY: spot.baseY,
      supportId: spot.supportId,
    });
    set({
      layout: {
        ...state.layout,
        elements: [...state.layout.elements, copy],
      },
      selectedElementId: copy.id,
      robotSelected: false,
    });
    return copy;
  },

  clearElements: () => {
    const state = get();
    set({
      layout: {
        ...state.layout,
        elements: [],
      },
      selectedElementId: null,
    });
  },

  setRobotStartPose: (x, y, headingRad) => {
    const state = get();
    const robotConfig = useRobotStore.getState().config;
    const nx = clampFieldCoord(x, 0.24, state.layout.widthM);
    const ny = clampFieldCoord(y, 0.24, state.layout.heightM);
    const nextHeading = headingRad ?? state.layout.startPose.headingRad;

    const posChanged =
      Math.abs(nx - state.layout.startPose.position.x) > 1e-6 ||
      Math.abs(ny - state.layout.startPose.position.y) > 1e-6;

    if (posChanged) {
      const check = evaluateRobotPose(nx, ny, state.layout, robotConfig);
      if (!check.valid) {
        if (headingRad !== undefined) {
          set({
            layout: {
              ...state.layout,
              startPose: {
                position: state.layout.startPose.position,
                headingRad: nextHeading,
              },
            },
          });
        }
        return false;
      }
    }

    set({
      layout: {
        ...state.layout,
        startPose: {
          position: { x: nx, y: ny },
          headingRad: nextHeading,
        },
      },
    });
    return true;
  },

  resetRobotStartPose: () => {
    const state = get();
    const robotConfig = useRobotStore.getState().config;
    const def = DEFAULT_ROBOT_START_POSE;
    const check = evaluateRobotPose(def.position.x, def.position.y, state.layout, robotConfig);
    set({
      layout: {
        ...state.layout,
        startPose: {
          position: check.valid ? { ...def.position } : state.layout.startPose.position,
          headingRad: def.headingRad,
        },
      },
    });
  },

  selectElement: (id) => set({ selectedElementId: id, robotSelected: false }),
  selectRobot: (selected = true) => set({ robotSelected: selected, selectedElementId: null }),
  clearSelection: () => set({ selectedElementId: null, robotSelected: false }),

  setPlacementTool: (tool) =>
    set({
      placementTool: tool,
      selectedElementId: null,
      robotSelected: false,
    }),

  setPlacementColor: (placementColor) => {
    const state = get();
    set({ placementColor });
    if (state.selectedElementId) {
      const selected = state.layout.elements.find((e) => e.id === state.selectedElementId);
      if (selected && FIELD_ELEMENT_CATALOG[selected.type].supportsColor) {
        state.updateElement(selected.id, { color: placementColor });
      }
    }
  },

  setPlacementTier: (placementTier) => {
    const state = get();
    set({ placementTier });
    if (state.selectedElementId) {
      const selected = state.layout.elements.find((e) => e.id === state.selectedElementId);
      if (selected && FIELD_ELEMENT_CATALOG[selected.type].supportsTier) {
        state.updateElement(selected.id, { tier: placementTier });
      }
    }
  },

  rotatePlacement: (deltaDeg = 45) => {
    const state = get();
    const deltaRad = (deltaDeg * Math.PI) / 180;
    if (state.selectedElementId) {
      const selected = state.layout.elements.find((e) => e.id === state.selectedElementId);
      if (selected && FIELD_ELEMENT_CATALOG[selected.type].supportsRotation) {
        const nextRot = snapAngleRad(selected.rotationRad + deltaRad, state.snapToGrid, 15);
        state.updateElement(selected.id, { rotationRad: nextRot });
      }
      return;
    }
    if (state.robotSelected) {
      const nextHeading = snapAngleRad(
        state.layout.startPose.headingRad + deltaRad,
        state.snapToGrid,
        15
      );
      state.setRobotStartPose(
        state.layout.startPose.position.x,
        state.layout.startPose.position.y,
        nextHeading
      );
      return;
    }
    set({ placementRotationRad: state.placementRotationRad + deltaRad });
  },

  toggleSnapToGrid: () => set((state) => ({ snapToGrid: !state.snapToGrid })),
  toggleShowTrail: () => set((state) => ({ showTrail: !state.showTrail })),
  setCode: (code, markDirty = true) => set({ code, codeDirty: markDirty }),
  setSpeedMultiplier: (speedMultiplier) => set({ speedMultiplier }),

  appendConsoleLog: (text, line = null) =>
    set((state) => {
      consoleSeq += 1;
      const next = [...state.consoleLogs, { id: consoleSeq, line, text }];
      return {
        consoleLogs: next.length > 100 ? next.slice(next.length - 100) : next,
      };
    }),

  clearConsoleLogs: () => set({ consoleLogs: [] }),

  loadLayout: (layout) =>
    set({
      layout,
      selectedElementId: null,
      robotSelected: false,
      placementTool: null,
    }),
}));
}

export const useSandboxStore: UseBoundStore<StoreApi<SandboxState>> =
  globalSandboxHost.__duducodeSandboxStore__ ??
  (globalSandboxHost.__duducodeSandboxStore__ = createSandboxStore());
