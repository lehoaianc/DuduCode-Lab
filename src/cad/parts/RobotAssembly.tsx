import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { RobotConfig } from '../../engine';
import { useRobotStore } from '../../store/robotStore';
import { useStudioStore } from '../../store/studioStore';
import {
  CHASSIS_ANCHORS,
  computeDistanceSensorMount,
  getLiftCarriageMount,
  getLiftOffsetCad,
  type Vec3,
} from './mountGeometry';
import { SnapInGroup } from './SnapInGroup';
import {
  CargoFrameMesh,
  ScoutFrameMesh,
  TitanFrameMesh,
  UChannelFrameMesh,
} from './ChassisParts';
import {
  GripWheelsMesh,
  MecanumWheelsMesh,
  OmniWheelsMesh,
  TankTreadsMesh,
} from './DrivetrainParts';
import {
  CatapultLauncherMesh,
  DozerPlowMesh,
  LinearSlideLiftMesh,
  MagneticPickerMesh,
  PrecisionClawMesh,
  RollerIntakeMesh,
} from './ManipulatorParts';
import {
  ColorOpticalSensorMesh,
  GpsLocatorSensorMesh,
  LineFollowerSensorMesh,
  UltrasonicSensorMesh,
} from './SensorParts';

function VisualPulseRing() {
  const soundEnabled = useStudioStore((s) => s.soundEnabled);
  const visualFirstMode = useStudioStore((s) => s.visualFirstMode);
  const lastSnapEvent = useRobotStore((s) => s.lastSnapEvent);
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const pulseRef = useRef({ progress: 1, active: false, peakOpacity: 0.45 });

  useEffect(() => {
    if (!lastSnapEvent) return;
    pulseRef.current.progress = 0;
    pulseRef.current.active = true;
    pulseRef.current.peakOpacity = !soundEnabled || visualFirstMode ? 0.78 : 0.42;
    if (matRef.current) {
      matRef.current.color.set(lastSnapEvent.color);
    }
  }, [lastSnapEvent, soundEnabled, visualFirstMode]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;

    if (!pulseRef.current.active) {
      mesh.visible = false;
      return;
    }

    const dt = Math.min(rawDelta, 0.05);
    pulseRef.current.progress += dt * 1.9;

    if (pulseRef.current.progress >= 1) {
      pulseRef.current.active = false;
      mesh.visible = false;
      return;
    }

    const t = pulseRef.current.progress;
    const scale = 0.9 + t * 1.35;
    mesh.visible = true;
    mesh.scale.set(scale, scale, 1);
    mat.opacity = (1 - t) * pulseRef.current.peakOpacity;
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, 0.012, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      visible={false}
    >
      <ringGeometry args={[0.85, 1.0, 48]} />
      <meshBasicMaterial ref={matRef} color="#7C3AED" transparent opacity={0} />
    </mesh>
  );
}

export interface ArenaRobotLiveState {
  readonly speedMps: number;
  readonly intakeActive: boolean;
  readonly clawClosed: boolean;
  readonly isHolding?: boolean;
  readonly magnetLowered: boolean;
  readonly magnetActive: boolean;
  readonly catapultReady: boolean;
  readonly cargoMoving?: boolean;
  readonly liftVisualCm: number;
}

export interface RobotAssemblyProps {
  readonly configOverride?: RobotConfig;
  readonly liveState?: ArenaRobotLiveState;
  readonly disableIdleBreath?: boolean;
  readonly disablePulseRing?: boolean;
  readonly disableSnap?: boolean;
}

export function RobotAssembly({
  configOverride,
  liveState,
  disableIdleBreath = false,
  disablePulseRing = false,
  disableSnap = false,
}: RobotAssemblyProps = {}) {
  const storeConfig = useRobotStore((s) => s.config);
  const slotVersions = useRobotStore((s) => s.slotVersions);
  const config = configOverride ?? storeConfig;
  const anchors = CHASSIS_ANCHORS[config.chassis];

  const upperBodyRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (upperBodyRef.current) {
      upperBodyRef.current.position.y = disableIdleBreath
        ? 0
        : Math.sin(clock.getElapsedTime() * 1.8) * 0.0025;
    }
  });

  const hasRollerIntake = config.frontTool === 'roller_intake';
  const isLiftCoupled =
    config.topTool === 'linear_slide_lift' &&
    (config.frontTool === 'servo_claw' || config.frontTool === 'magnetic_picker');
  const liftOffsetY = liveState ? getLiftOffsetCad(anchors, liveState.liftVisualCm) : 0;
  const baseCarriagePos = isLiftCoupled ? getLiftCarriageMount(anchors) : undefined;
  const liftCarriagePos: Vec3 | undefined = baseCarriagePos
    ? [baseCarriagePos[0], baseCarriagePos[1] + liftOffsetY, baseCarriagePos[2]]
    : undefined;
  const distanceMount = computeDistanceSensorMount(anchors, config.frontTool, config.topTool);

  const drivetrainTrigger = disableSnap ? 0 : slotVersions.drivetrain;
  const chassisTrigger = disableSnap ? 0 : slotVersions.chassis;
  const manipulatorTrigger = disableSnap ? 0 : slotVersions.manipulator;
  const sensorTrigger = disableSnap ? 0 : slotVersions.sensor;

  return (
    <group>
      {/* Grounded Drivetrain — exact flush contact at y = 0.000 */}
      <SnapInGroup triggerKey={drivetrainTrigger}>
        {config.drivetrain === 'grip' && (
          <GripWheelsMesh anchors={anchors} wheelSpeedMps={liveState?.speedMps} />
        )}
        {config.drivetrain === 'omni' && (
          <OmniWheelsMesh anchors={anchors} wheelSpeedMps={liveState?.speedMps} />
        )}
        {config.drivetrain === 'mecanum' && (
          <MecanumWheelsMesh anchors={anchors} wheelSpeedMps={liveState?.speedMps} />
        )}
        {config.drivetrain === 'treads' && (
          <TankTreadsMesh anchors={anchors} wheelSpeedMps={liveState?.speedMps} />
        )}
      </SnapInGroup>

      {/* Gently breathing upper body: Chassis + Manipulators + Sensors */}
      <group ref={upperBodyRef}>
        <SnapInGroup triggerKey={chassisTrigger}>
          {config.chassis === 'scout' && (
            <ScoutFrameMesh
              anchors={anchors}
              hasRollerIntake={hasRollerIntake}
              topTool={config.topTool}
            />
          )}
          {config.chassis === 'uchannel' && (
            <UChannelFrameMesh
              anchors={anchors}
              hasRollerIntake={hasRollerIntake}
              topTool={config.topTool}
            />
          )}
          {config.chassis === 'cargo' && (
            <CargoFrameMesh
              anchors={anchors}
              hasRollerIntake={hasRollerIntake}
              topTool={config.topTool}
            />
          )}
          {config.chassis === 'titan' && (
            <TitanFrameMesh
              anchors={anchors}
              hasRollerIntake={hasRollerIntake}
              topTool={config.topTool}
            />
          )}
        </SnapInGroup>

        <SnapInGroup triggerKey={manipulatorTrigger}>
          {config.frontTool === 'roller_intake' && (
            <RollerIntakeMesh
              anchors={anchors}
              topTool={config.topTool}
              intakeDirection={liveState ? (liveState.intakeActive ? 1 : 0) : 1}
            />
          )}
          {config.frontTool === 'servo_claw' && (
            <PrecisionClawMesh
              anchors={anchors}
              mountPosition={liftCarriagePos}
              onLift={isLiftCoupled}
              clawClosed={liveState?.clawClosed}
              isHolding={liveState?.isHolding}
            />
          )}
          {config.frontTool === 'magnetic_picker' && (
            <MagneticPickerMesh
              anchors={anchors}
              mountPosition={liftCarriagePos}
              onLift={isLiftCoupled}
              magnetLowered={liveState?.magnetLowered}
              magnetActive={liveState?.magnetActive}
            />
          )}
          {config.frontTool === 'pusher_plow' && <DozerPlowMesh anchors={anchors} />}

          {config.topTool === 'catapult_launcher' && (
            <CatapultLauncherMesh
              anchors={anchors}
              intakeDirection={
                liveState ? (liveState.intakeActive || liveState.cargoMoving ? 1 : 0) : 1
              }
              catapultReady={liveState?.catapultReady}
            />
          )}
          {config.topTool === 'linear_slide_lift' && (
            <LinearSlideLiftMesh anchors={anchors} liftOffsetY={liftOffsetY} />
          )}
        </SnapInGroup>

        <SnapInGroup triggerKey={sensorTrigger}>
          {config.sensors.distance && (
            <UltrasonicSensorMesh
              anchors={anchors}
              mountPos={distanceMount.position}
              mastHeight={distanceMount.mastHeight}
              scale={distanceMount.scale}
            />
          )}
          {config.sensors.color && (
            <ColorOpticalSensorMesh
              anchors={anchors}
              frontTool={config.frontTool}
              topTool={config.topTool}
            />
          )}
          {config.sensors.lineFollower && <LineFollowerSensorMesh anchors={anchors} />}
          {config.sensors.gps && (
            <GpsLocatorSensorMesh anchors={anchors} topTool={config.topTool} />
          )}
        </SnapInGroup>
      </group>

      {/* Visual-First floor ripple pulse on part change */}
      {!disablePulseRing && <VisualPulseRing />}
    </group>
  );
}
