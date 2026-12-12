export interface CadViewportConfig {
  readonly gridSizeMeters: number;
  readonly showViewCube: boolean;
  readonly backgroundColor: string;
}

export const DEFAULT_CAD_CONFIG: CadViewportConfig = {
  gridSizeMeters: 2.0,
  showViewCube: true,
  backgroundColor: '#F6F8FC',
} as const;

export { CadViewport, type CameraPresetId } from './CadViewport';
export { CadGarageWorkspace } from './CadGarageWorkspace';
export { PartSelectorPanel } from './PartSelectorPanel';
export { RobotSummaryStrip } from './RobotSummaryStrip';
export { PartIcon } from './PartIcon';
export { PartPreview3D, PART_PREVIEW_TRANSFORMS } from './PartPreview3D';
export { RobotAssembly, type ArenaRobotLiveState } from './parts/RobotAssembly';
export { isWebGLAvailable } from './webglSupport';
export {
  CHASSIS_ANCHORS,
  CAD_COLORS,
  getCatapultProfile,
  getLiftCarriageMount,
  computeDistanceSensorMount,
  computeColorSensorMount,
  computeLineFollowerPos,
  computeGpsPos,
  type CatapultProfile,
  type ChassisAnchors,
  type DistanceSensorMount,
  type ColorSensorMountSpec,
  type Vec3,
} from './parts/mountGeometry';
