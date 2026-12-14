import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type * as THREE from 'three';
import type { FrontToolId, TopToolId } from '../../engine';
import {
  CAD_COLORS,
  computeColorSensorMount,
  computeDistanceSensorMount,
  computeGpsPos,
  computeLineFollowerPos,
  type ChassisAnchors,
  type Vec3,
} from './mountGeometry';

function UltrasonicHead({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Main rounded clearcoat violet sensor housing */}
      <RoundedBox args={[0.42, 0.18, 0.16]} radius={0.045} smoothness={4} castShadow>
        <meshPhysicalMaterial
          color={CAD_COLORS.sensorViolet}
          roughness={0.28}
          metalness={0.05}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
          envMapIntensity={0.85}
        />
      </RoundedBox>
      {/* Crisp white front faceplate */}
      <RoundedBox
        args={[0.36, 0.13, 0.03]}
        radius={0.02}
        smoothness={3}
        position={[0, 0, 0.075]}
      >
        <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.32} />
      </RoundedBox>
      {/* Twin brushed-aluminum transducer eyes */}
      {([-0.1, 0.1] as const).map((ex, idx) => (
        <group key={idx} position={[ex, 0, 0.09]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.056, 0.056, 0.04, 22]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </mesh>
          <mesh position={[0, 0, 0.018]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.012, 16]} />
            <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
          </mesh>
          {/* Glowing cyan sensor ring */}
          <mesh position={[0, 0, 0.022]}>
            <torusGeometry args={[0.048, 0.007, 10, 24]} />
            <meshStandardMaterial
              color={CAD_COLORS.sensorCyan}
              emissive={CAD_COLORS.sensorCyan}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Tactile REV-style optical color pod with white lens collar and glowing ring.
 */
function OpticalModule({ position }: { position: [number, number, number] }) {
  const ringRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (ringRef.current) {
      ringRef.current.emissiveIntensity = 0.55 + Math.sin(clock.getElapsedTime() * 3.0) * 0.2;
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.066, 0]}>
        <cylinderGeometry args={[0.042, 0.048, 0.024, 16]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </mesh>
      <RoundedBox args={[0.22, 0.11, 0.2]} radius={0.035} smoothness={4} castShadow>
        <meshPhysicalMaterial
          color={CAD_COLORS.sensorViolet}
          roughness={0.28}
          metalness={0.05}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
          envMapIntensity={0.85}
        />
      </RoundedBox>
      <mesh position={[0, -0.058, 0]} castShadow>
        <cylinderGeometry args={[0.068, 0.068, 0.02, 20]} />
        <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.044, 0.011, 10, 24]} />
        <meshStandardMaterial
          ref={ringRef}
          color={CAD_COLORS.sensorCyan}
          emissive={CAD_COLORS.sensorCyan}
          emissiveIntensity={0.6}
        />
      </mesh>
      <mesh position={[0, -0.068, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.01, 14]} />
        <meshStandardMaterial color="#0F172A" roughness={0.2} metalness={0.5} />
      </mesh>
    </group>
  );
}

export function UltrasonicSensorMesh({
  anchors,
  mountPos,
  mastHeight,
  scale = 1,
}: {
  anchors: ChassisAnchors;
  mountPos?: Vec3;
  mastHeight?: number;
  scale?: number;
}) {
  const defaultMount = computeDistanceSensorMount(anchors, 'none', 'none');
  const pos = mountPos ?? defaultMount.position;
  const h = mastHeight ?? defaultMount.mastHeight;

  return (
    <group position={[pos[0], pos[1], pos[2]]} scale={scale}>
      {/* Base mount plate seated flush on top of deck + 2 metallic mounting bolts */}
      <RoundedBox args={[0.22, 0.04, 0.16]} radius={0.016} smoothness={3} position={[0, 0.02, 0]} castShadow>
        <meshStandardMaterial color={CAD_COLORS.sensorViolet} roughness={0.32} />
      </RoundedBox>
      {([-0.075, 0.075] as const).map((bx) => (
        <mesh key={bx} position={[bx, 0.044, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.012, 6]} />
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </mesh>
      ))}
      {/* Vertical mast */}
      <RoundedBox
        args={[0.1, h, 0.1]}
        radius={0.025}
        smoothness={3}
        position={[0, 0.03 + h / 2, 0]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.sensorLight} roughness={0.34} />
      </RoundedBox>
      {/* Twin-eye head tilted slightly down matching the fixed optical ray */}
      <UltrasonicHead position={[0, 0.06 + h, 0.02]} rotation={[0.12, 0, 0]} />
    </group>
  );
}

/**
 * Optical Color Sensor — strictly front-center (`x = 0`), mounted via overhead
 * arch crossbar above Roller Intake, on the Linear Slide Lift carriage, or on
 * the front nose bridge with zero clipping.
 */
export function ColorOpticalSensorMesh({
  anchors,
  frontTool = 'none',
  topTool = 'none',
}: {
  anchors: ChassisAnchors;
  frontTool?: FrontToolId | 'none';
  topTool?: TopToolId | 'none';
}) {
  const { position, pitchRad, bracketStyle } = computeColorSensorMount(
    anchors,
    frontTool,
    topTool
  );
  const channelW = Math.min(0.54, anchors.bodyW * 0.45);

  return (
    <group position={[position[0], position[1], position[2]]}>
      {bracketStyle === 'intake_arch' && (() => {
        const isCatapult = topTool === 'catapult_launcher';
        const archLegX = channelW / 2 + 0.095;
        const dropY = isCatapult ? -0.255 : -0.265;
        const backZ = -0.08;
        const crossbarY = 0.072;
        const crossbarZ = -0.028;
        const legDy = crossbarY - dropY;
        const legDz = crossbarZ - backZ;
        const legLen = Math.hypot(legDy, legDz);
        const legAngleX = Math.atan2(legDz, legDy);
        const legMidY = (crossbarY + dropY) / 2;
        const legMidZ = (crossbarZ + backZ) / 2;
        return (
          <group>
            {/* Overhead swept brushed-silver brow crossbar */}
            <RoundedBox
              args={[archLegX * 2 + 0.04, 0.034, 0.052]}
              radius={0.01}
              smoothness={2}
              position={[0, crossbarY, crossbarZ]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
            </RoundedBox>
            {([-1, 1] as const).map((side) => (
              <group key={side}>
                <RoundedBox
                  args={[0.036, legLen, 0.048]}
                  radius={0.01}
                  smoothness={2}
                  position={[side * archLegX, legMidY, legMidZ]}
                  rotation={[legAngleX, 0, 0]}
                  castShadow
                >
                  <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
                </RoundedBox>
                <mesh
                  position={[side * (archLegX - 0.014), dropY, backZ]}
                  rotation={[0, 0, Math.PI / 2]}
                  castShadow
                >
                  <cylinderGeometry args={[0.038, 0.038, 0.036, 16]} />
                  <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })()}

      {bracketStyle === 'lift_carriage' && (
        <group>
          {/* Twin-strut U-straddle mount clearing centered white tension cord and Stage-2 Lift rails */}
          <RoundedBox
            args={[0.23, 0.034, 0.05]}
            radius={0.01}
            smoothness={2}
            position={[0, 0.03, -0.06]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
          </RoundedBox>
          {([-0.095, 0.095] as const).map((sx) => (
            <group key={sx} position={[sx, 0, 0]}>
              <RoundedBox
                args={[0.036, 0.21, 0.042]}
                radius={0.009}
                smoothness={2}
                position={[0, -0.062, -0.06]}
                castShadow
              >
                <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
              </RoundedBox>
              <RoundedBox
                args={[0.038, 0.034, 0.095]}
                radius={0.008}
                smoothness={2}
                position={[0, -0.155, -0.095]}
                castShadow
              >
                <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
              </RoundedBox>
            </group>
          ))}
        </group>
      )}

      {bracketStyle === 'nose_bridge' && (() => {
        const isPlow = frontTool === 'pusher_plow';
        const armLen = isPlow ? 0.2 : 0.14;
        const armZ = isPlow ? -0.11 : -0.08;
        const flangeZ = armZ - armLen / 2 + 0.014;
        return (
          <group>
            <RoundedBox
              args={[0.14, 0.036, armLen]}
              radius={0.01}
              smoothness={2}
              position={[0, 0.035, armZ]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
            </RoundedBox>
            <RoundedBox
              args={[0.18, 0.064, 0.03]}
              radius={0.01}
              smoothness={2}
              position={[0, 0.035, flangeZ]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
            </RoundedBox>
          </group>
        );
      })()}

      {bracketStyle === 'lower_bumper' && (() => {
        const isOnLift = topTool === 'linear_slide_lift';
        const armLen = isOnLift ? 0.15 : 0.125;
        const armZ = isOnLift ? -0.09 : -0.075;
        const flangeZ = armZ - armLen / 2 + 0.012;
        return (
          <group position={[0, 0.025, 0]}>
            <RoundedBox
              args={[0.15, 0.04, armLen]}
              radius={0.01}
              smoothness={2}
              position={[0, 0, armZ]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
            </RoundedBox>
            <RoundedBox
              args={[0.2, 0.064, 0.03]}
              radius={0.01}
              smoothness={2}
              position={[0, 0.002, flangeZ]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
            </RoundedBox>
          </group>
        );
      })()}

      <group rotation={[pitchRad, 0, 0]}>
        <OpticalModule position={[0, 0, 0]} />
      </group>
    </group>
  );
}

/**
 * Single-hero Color Sensor centered at [0, 0, 0] for live 3D workbench previews.
 */
export function SingleColorSensorPreviewMesh() {
  return (
    <group position={[0, 0, 0]} rotation={[-Math.PI / 3, 0, 0]}>
      <RoundedBox args={[0.16, 0.04, 0.16]} radius={0.012} smoothness={2} position={[0, 0.08, 0]} castShadow>
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
      </RoundedBox>
      <OpticalModule position={[0, 0, 0]} />
    </group>
  );
}

/**
 * 3-Channel IR Line Follower mounted cleanly under the front nose above the mat.
 */
export function LineFollowerSensorMesh({
  anchors,
  centered = false,
}: {
  anchors: ChassisAnchors;
  centered?: boolean;
}) {
  const [x, y, z] = centered ? [0, 0, 0] : computeLineFollowerPos(anchors);

  return (
    <group position={[x, y, z]}>
      {/* Twin brushed-silver vertical standoffs connecting up to chassis underside */}
      {!centered &&
        ([-0.16, 0.16] as const).map((sx, idx) => (
          <mesh key={idx} position={[sx, 0.11, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.016, 0.2, 10]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
          </mesh>
        ))}

      {/* Bright violet sensor bar housing */}
      <RoundedBox args={[0.44, 0.048, 0.12]} radius={0.016} smoothness={3} castShadow>
        <meshPhysicalMaterial
          color={CAD_COLORS.sensorViolet}
          roughness={0.28}
          metalness={0.05}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
        />
      </RoundedBox>
      <RoundedBox args={[0.38, 0.014, 0.07]} radius={0.005} smoothness={2} position={[0, 0.025, 0]}>
        <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.32} />
      </RoundedBox>

      {/* 3 downward IR emitter/receiver eyes + subtle cyan indicators */}
      {([-0.13, 0, 0.13] as const).map((ix, idx) => (
        <group key={idx} position={[ix, -0.025, 0]}>
          <mesh>
            <cylinderGeometry args={[0.028, 0.028, 0.016, 14]} />
            <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.052, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.008, 10]} />
            <meshStandardMaterial
              color={CAD_COLORS.sensorCyan}
              emissive={CAD_COLORS.sensorCyan}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Field GPS Locator mounted on a rear-right corner mast clear of outtakes.
 */
export function GpsLocatorSensorMesh({
  anchors,
  topTool = 'none',
  centered = false,
}: {
  anchors: ChassisAnchors;
  topTool?: TopToolId | 'none';
  centered?: boolean;
}) {
  const [x, y, z] = centered ? [0, -0.18, 0] : computeGpsPos(anchors, topTool);
  const needsOutboardArm = !centered && topTool === 'catapult_launcher';

  return (
    <group position={[x, y, z]}>
      {needsOutboardArm && (
        <RoundedBox
          args={[0.14, 0.036, 0.12]}
          radius={0.01}
          smoothness={2}
          position={[-0.06, -0.015, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
        </RoundedBox>
      )}
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.068, 0.075, 0.04, 16]} />
        <meshStandardMaterial color={CAD_COLORS.sensorViolet} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.026, 0.3, 14]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </mesh>
      <group position={[0, 0.34, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.048, 24]} />
          <meshPhysicalMaterial
            color={CAD_COLORS.sensorViolet}
            roughness={0.28}
            metalness={0.05}
            clearcoat={0.35}
            clearcoatRoughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.026, 0]}>
          <cylinderGeometry args={[0.082, 0.082, 0.01, 20]} />
          <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.033, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.008, 12]} />
          <meshStandardMaterial
            color={CAD_COLORS.ledGreen}
            emissive={CAD_COLORS.ledGreen}
            emissiveIntensity={0.6}
          />
        </mesh>
      </group>
    </group>
  );
}
