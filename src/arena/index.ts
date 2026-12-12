export type ArenaMode = 'mission' | 'freeplay' | 'mini-match';

export interface ArenaDimensions {
  readonly widthMeters: number;
  readonly heightMeters: number;
  readonly tileSizeMeters: number;
}

export const DEFAULT_ARENA_DIMENSIONS: ArenaDimensions = {
  widthMeters: 3.6,
  heightMeters: 3.6,
  tileSizeMeters: 0.6,
} as const;

export * from './fieldTypes';
export * from './fieldPlacement';
export * from './arena3DMath';
export * from './arenaRenderer';
export { ArenaCanvas } from './ArenaCanvas';
export { ArenaViewport3D, type ArenaCameraPreset } from './ArenaViewport3D';
export { ArenaWorkspace } from './ArenaWorkspace';
export { FieldToolkitBar } from './FieldToolkitBar';
export { GamepadPanel } from './GamepadPanel';
export { TelemetryStrip } from './TelemetryStrip';
