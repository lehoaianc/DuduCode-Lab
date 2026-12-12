import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { TopToolId } from '../../engine';
import {
  CAD_COLORS,
  getCatapultProfile,
  getLiftCarriageMount,
  type ChassisAnchors,
  type Vec3,
} from './mountGeometry';

const UP_VEC = new THREE.Vector3(0, 1, 0);
const RUBBER_BAND_ANGLES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
const INTAKE_SPIN_SPEED = 3.6;
const WHEEL_RIB_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const BASE_TRANSFER_WHEEL_XS = [-0.175, -0.058, 0.058, 0.175] as const;

function TensionBand({
  start,
  end,
  color,
  radius = 0.016,
  flat = false,
  width = 0.022,
  thickness = 0.0045,
}: {
  start: Vec3;
  end: Vec3;
  color: string;
  radius?: number;
  flat?: boolean;
  width?: number;
  thickness?: number;
}) {
  const { mid, length, quaternion } = useMemo(() => {
    const a = new THREE.Vector3(start[0], start[1], start[2]);
    const b = new THREE.Vector3(end[0], end[1], end[2]);
    const dir = b.clone().sub(a);
    const len = Math.max(0.01, dir.length());
    const q = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir.normalize());
    const m: [number, number, number] = [
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.z + b.z) / 2,
    ];
    return { mid: m, length: len, quaternion: q };
  }, [start, end]);

  return (
    <mesh position={mid} quaternion={quaternion} castShadow>
      {flat ? (
        <boxGeometry args={[width, length, thickness]} />
      ) : (
        <cylinderGeometry args={[radius, radius, length, 10]} />
      )}
      <meshStandardMaterial
        color={color}
        roughness={flat ? 0.88 : 0.36}
        metalness={0.0}
      />
    </mesh>
  );
}

/**
 * Machined mechanical mounting bracket & clevis servo hinge connecting
 * front manipulators cleanly onto the chassis bulkhead or Lift carriage.
 */
function FrontMountHinge({
  width = 0.42,
  hingeZ = 0.06,
  yOffset = 0,
}: {
  width?: number;
  hingeZ?: number;
  yOffset?: number;
}) {
  const clevisSpan = width * 0.56;
  const boltX = width * 0.36;

  return (
    <group position={[0, yOffset, 0]}>
      <RoundedBox
        args={[width, 0.13, 0.06]}
        radius={0.016}
        smoothness={3}
        position={[0, 0, 0.01]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </RoundedBox>

      {([-boltX, boltX] as const).map((bx) =>
        ([-0.036, 0.036] as const).map((by) => (
          <mesh
            key={`${bx}-${by}`}
            position={[bx, by, 0.042]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.016, 0.016, 0.01, 6]} />
            <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.35} metalness={0.68} />
          </mesh>
        ))
      )}

      {([-clevisSpan / 2, clevisSpan / 2] as const).map((cx) => (
        <RoundedBox
          key={cx}
          args={[0.045, 0.095, hingeZ + 0.04]}
          radius={0.012}
          smoothness={3}
          position={[cx, 0, hingeZ / 2 + 0.01]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </RoundedBox>
      ))}

      <mesh position={[0, 0, hingeZ]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, clevisSpan + 0.09, 14]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </mesh>
      <mesh position={[0, 0, hingeZ]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.038, 0.038, clevisSpan - 0.06, 16]} />
        <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.55} metalness={0.35} />
      </mesh>
    </group>
  );
}

// ── SERVO CLAW (SLOT 1 FRONT TOOL) ──────────────────────────────────────────

export function PrecisionClawMesh({
  anchors,
  mountPosition,
  onLift = false,
  clawClosed,
  isHolding = false,
}: {
  anchors: ChassisAnchors;
  mountPosition?: Vec3;
  onLift?: boolean;
  clawClosed?: boolean;
  isHolding?: boolean;
}) {
  const leftFingerRef = useRef<THREE.Group>(null);
  const rightFingerRef = useRef<THREE.Group>(null);
  const pos: Vec3 = mountPosition ?? [0, anchors.frontY, anchors.frontZ];
  const jawY = onLift ? 0 : -0.02;

  useFrame(({ clock }, rawDelta) => {
    if (clawClosed === undefined) {
      const pinch = Math.sin(clock.getElapsedTime() * 2.1) * 0.07;
      if (leftFingerRef.current) leftFingerRef.current.rotation.y = -0.16 + pinch;
      if (rightFingerRef.current) rightFingerRef.current.rotation.y = 0.16 - pinch;
      return;
    }
    const dt = Math.min(rawDelta, 0.05);
    const target = !clawClosed ? -0.36 : isHolding ? -0.1 : 0.16;
    const alpha = 1 - Math.exp(-dt * 12);
    if (leftFingerRef.current) {
      leftFingerRef.current.rotation.y += (target - leftFingerRef.current.rotation.y) * alpha;
    }
    if (rightFingerRef.current) {
      rightFingerRef.current.rotation.y += (-target - rightFingerRef.current.rotation.y) * alpha;
    }
  });

  return (
    <group position={[pos[0], pos[1], pos[2]]}>
      <FrontMountHinge
        width={onLift ? 0.34 : 0.4}
        hingeZ={0.065}
        yOffset={onLift ? 0 : 0.02}
      />

      {/* Compact raised connector links when mounted on front bulkhead so jaws sit at mid-cube gripping height */}
      {!onLift && (
        <group position={[0, 0.005, 0.095]} rotation={[0.28, 0, 0]}>
          {([-0.09, 0.09] as const).map((nx) => (
            <RoundedBox key={nx} args={[0.045, 0.055, 0.13]} radius={0.012} smoothness={2} position={[nx, 0, 0]} castShadow>
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
            </RoundedBox>
          ))}
        </group>
      )}

      <group position={[0, jawY, onLift ? 0.02 : 0.05]}>
        {/* Clearcoat orange ABS servo gearbox housing */}
        <RoundedBox
          args={[0.3, 0.14, 0.22]}
          radius={0.04}
          smoothness={4}
          position={[0, 0.01, 0.16]}
          castShadow
        >
          <meshPhysicalMaterial
            color={CAD_COLORS.manipulatorOrange}
            roughness={0.28}
            metalness={0.05}
            clearcoat={0.35}
            clearcoatRoughness={0.25}
            envMapIntensity={0.85}
          />
        </RoundedBox>

        {/* Top brushed steel servo spline boss */}
        <mesh position={[0, 0.09, 0.17]} castShadow>
          <cylinderGeometry args={[0.068, 0.068, 0.026, 18]} />
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </mesh>
        <mesh position={[0, 0.106, 0.17]}>
          <cylinderGeometry args={[0.026, 0.026, 0.012, 6]} />
          <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.35} metalness={0.65} />
        </mesh>

        {/* Left articulated claw finger + rubberized grip pad */}
        <group ref={leftFingerRef} position={[-0.12, 0, 0.24]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.02, 6]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </mesh>
          <RoundedBox
            args={[0.078, 0.096, 0.34]}
            radius={0.025}
            smoothness={3}
            position={[-0.08, 0, 0.16]}
            rotation={[0, -0.22, 0]}
            castShadow
          >
            <meshPhysicalMaterial
              color={CAD_COLORS.manipulatorOrange}
              roughness={0.28}
              metalness={0.05}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
              envMapIntensity={0.85}
            />
          </RoundedBox>
          <RoundedBox
            args={[0.068, 0.105, 0.18]}
            radius={0.02}
            smoothness={3}
            position={[-0.02, 0, 0.36]}
            rotation={[0, 0.45, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
          </RoundedBox>
        </group>

        {/* Right articulated claw finger + rubberized grip pad */}
        <group ref={rightFingerRef} position={[0.12, 0, 0.24]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.02, 6]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </mesh>
          <RoundedBox
            args={[0.078, 0.096, 0.34]}
            radius={0.025}
            smoothness={3}
            position={[0.08, 0, 0.16]}
            rotation={[0, 0.22, 0]}
            castShadow
          >
            <meshPhysicalMaterial
              color={CAD_COLORS.manipulatorOrange}
              roughness={0.28}
              metalness={0.05}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
              envMapIntensity={0.85}
            />
          </RoundedBox>
          <RoundedBox
            args={[0.068, 0.105, 0.18]}
            radius={0.02}
            smoothness={3}
            position={[0.02, 0, 0.36]}
            rotation={[0, -0.45, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
          </RoundedBox>
        </group>
      </group>
    </group>
  );
}

// ── ROLLER INTAKE (FLAT LATEX RUBBER-BAND DRUM + STANDALONE / CATAPULT FEED) ─

function RubberBandDrum({
  channelW,
  discX,
  bandLen,
  drumRef,
}: {
  channelW: number;
  discX: number;
  bandLen: number;
  drumRef: React.RefObject<THREE.Group | null>;
}) {
  return (
    <group ref={drumRef}>
      {/* Central hex drive shaft */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.024, 0.024, channelW + 0.14, 6]} />
        <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.28} metalness={0.84} />
      </mesh>

      {/* Left & Right circular notched end-discs + yellow inner hub collars */}
      {([-discX, discX] as const).map((dx) => (
        <group key={dx} position={[dx, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.118, 0.118, 0.026, 24]} />
            <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.16} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.058, 0.058, 0.034, 16]} />
            <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.32} />
          </mesh>
          {RUBBER_BAND_ANGLES.map((angle, ni) => (
            <mesh
              key={ni}
              position={[0, Math.cos(angle) * 0.116, Math.sin(angle) * 0.116]}
              rotation={[angle, 0, 0]}
            >
              <boxGeometry args={[0.03, 0.015, 0.014]} />
              <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 12 parallel looped flat latex rubber bands (wide tangent ribbon, ultra-thin radial profile) */}
      {RUBBER_BAND_ANGLES.map((angle, idx) => {
        const bandColor = idx % 2 === 0 ? CAD_COLORS.latexBand : CAD_COLORS.latexBandAlt;
        return (
          <group key={idx} rotation={[angle, 0, 0]}>
            <mesh position={[0, 0.116, 0]} castShadow>
              <boxGeometry args={[bandLen, 0.0042, 0.022]} />
              <meshStandardMaterial color={bandColor} roughness={0.88} metalness={0.0} />
            </mesh>
            <mesh position={[0, 0.106, 0]}>
              <boxGeometry args={[bandLen, 0.0034, 0.016]} />
              <meshStandardMaterial color={bandColor} roughness={0.88} metalness={0.0} />
            </mesh>
            {([-discX, discX] as const).map((dx) => (
              <mesh key={dx} position={[dx, 0.114, 0]}>
                <boxGeometry args={[0.028, 0.012, 0.024]} />
                <meshStandardMaterial color={bandColor} roughness={0.88} metalness={0.0} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/**
 * Elevated ramp transfer station carrying 4 matte-black rubber compression
 * wheels on a raised hex shaft with generous daylight clearance above the floor.
 */
function BlackRubberTransferRow({
  position,
  rotationX = 0,
  channelW,
  intakeDirection = 1,
}: {
  position: Vec3;
  rotationX?: number;
  channelW: number;
  intakeDirection?: 1 | -1 | 0;
}) {
  const rollerRef = useRef<THREE.Group>(null);
  const railX = channelW / 2 + 0.015;
  const wheelXs = BASE_TRANSFER_WHEEL_XS.map((x) => (x * channelW) / 0.54);

  useFrame(({ clock }) => {
    if (rollerRef.current) {
      rollerRef.current.rotation.x = clock.getElapsedTime() * INTAKE_SPIN_SPEED * intakeDirection;
    }
  });

  return (
    <group position={[position[0], position[1], position[2]]} rotation={[rotationX, 0, 0]}>
      {/* Raised brushed-silver bearing stanchions anchoring squarely onto orange ramp rails */}
      {([-railX, railX] as const).map((rx, idx) => (
        <group key={idx} position={[rx, 0, 0]}>
          <RoundedBox
            args={[0.03, 0.215, 0.046]}
            radius={0.008}
            smoothness={2}
            position={[0, -0.1, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
          </RoundedBox>
          <mesh position={[idx === 0 ? -0.012 : 0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 0.026, 14]} />
            <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.5} />
          </mesh>
          <mesh position={[idx === 0 ? -0.028 : 0.028, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, 0.01, 6]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Synchronized hex axle + 4 matte-black rubber compression wheels */}
      <group ref={rollerRef}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.017, 0.017, channelW + 0.08, 6]} />
          <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.28} metalness={0.84} />
        </mesh>

        {wheelXs.map((wx, idx) => (
          <group key={idx} position={[wx, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.068, 0.068, 0.052, 24]} />
              <meshStandardMaterial color="#1E2228" roughness={0.88} metalness={0.02} />
            </mesh>
            {WHEEL_RIB_ANGLES.map((angle, ri) => (
              <mesh
                key={ri}
                position={[0, Math.cos(angle) * 0.067, Math.sin(angle) * 0.067]}
                rotation={[angle, 0, 0]}
              >
                <boxGeometry args={[0.048, 0.008, 0.012]} />
                <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.9} metalness={0.0} />
              </mesh>
            ))}
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.036, 0.036, 0.056, 16]} />
              <meshStandardMaterial color={CAD_COLORS.chassisDeepTeal} roughness={0.34} metalness={0.18} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.02, 0.02, 0.06, 6]} />
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

export function RollerIntakeMesh({
  anchors,
  topTool = 'none',
  isPreview = false,
  intakeDirection = 1,
}: {
  anchors: ChassisAnchors;
  topTool?: TopToolId | 'none';
  isPreview?: boolean;
  intakeDirection?: 1 | -1 | 0;
}) {
  const drumRef = useRef<THREE.Group>(null);
  const channelW = Math.min(0.54, anchors.bodyW * 0.45);
  const armX = channelW / 2 + 0.045;
  const discX = channelW / 2 - 0.025;
  const bandLen = channelW - 0.03;
  const isCompactCatapult = !isPreview && topTool === 'catapult_launcher';

  useFrame(({ clock }) => {
    if (drumRef.current) {
      // Positive X rotation sweeps bottom rubber bands backward (-Z) up the intake ramp
      drumRef.current.rotation.x = clock.getElapsedTime() * INTAKE_SPIN_SPEED * intakeDirection;
    }
  });

  if (isCompactCatapult) {
    const profile = getCatapultProfile(anchors);
    const drumY = profile.row1Pos[1] - anchors.frontY;
    const drumZ = profile.row1Pos[2] - anchors.frontZ;
    const drumPos: Vec3 = [0, drumY, drumZ];
    const beltDy = drumY + 0.08;
    const beltDz = drumZ - 0.44;
    const beltLen = Math.hypot(beltDy, beltDz);
    const beltAngleX = -Math.atan2(beltDy, beltDz);
    const stDy = drumY + 0.12;
    const stDz = drumZ - 0.54;
    const stLen = Math.hypot(stDy, stDz) + 0.04;
    const stAngleX = Math.atan2(stDz, stDy);

    return (
      <group position={[0, anchors.frontY, anchors.frontZ]}>
        {/* Forward-reaching feeder cheek brackets aligning Row 1 drum with gentle ~28 deg ramp */}
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * armX, 0, 0]}>
            <RoundedBox args={[0.052, 0.13, 0.1]} radius={0.015} smoothness={2} position={[0, -0.02, 0.02]} castShadow>
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
            </RoundedBox>
            <RoundedBox
              args={[0.046, 0.13, 0.58]}
              radius={0.02}
              smoothness={3}
              position={[0, -0.095, 0.32]}
              rotation={[0.26, 0, 0]}
              castShadow
            >
              <meshPhysicalMaterial
                color={CAD_COLORS.manipulatorOrange}
                roughness={0.28}
                metalness={0.05}
                clearcoat={0.35}
                clearcoatRoughness={0.25}
                envMapIntensity={0.85}
              />
            </RoundedBox>
            <RoundedBox
              args={[0.05, 0.024, 0.54]}
              radius={0.008}
              smoothness={2}
              position={[0, -0.022, 0.31]}
              rotation={[0.26, 0, 0]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
            </RoundedBox>

            {/* Forward-upward diagonal stanchion cradling Row 1 drum cleanly above pickup bevel */}
            <RoundedBox
              args={[0.044, stLen, 0.072]}
              radius={0.014}
              smoothness={2}
              position={[0, (drumY - 0.12) / 2, (drumZ + 0.54) / 2]}
              rotation={[stAngleX, 0, 0]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.8} />
            </RoundedBox>

            {/* Top bearing pillow block & hex shaft locknut */}
            <mesh position={[side * 0.022, drumY, drumZ]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.044, 0.044, 0.03, 16]} />
              <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.5} />
            </mesh>
            <mesh position={[side * 0.04, drumY, drumZ]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.018, 0.018, 0.012, 6]} />
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Right-side compact gearmotor + yellow drive belt up-forward to Row 1 drum */}
        <group position={[armX + 0.052, -0.08, 0.44]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.044, 0.044, 0.1, 16]} />
            <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
          </mesh>
          <RoundedBox
            args={[0.024, 0.048, beltLen]}
            radius={0.01}
            smoothness={2}
            position={[-0.012, beltDy / 2, beltDz / 2]}
            rotation={[beltAngleX, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
          </RoundedBox>
        </group>

        {/* Brushed aluminum pickup scoop bevel meeting Catapult's gentle front ramp */}
        <RoundedBox
          args={[channelW - 0.03, 0.018, 0.1]}
          radius={0.006}
          smoothness={2}
          position={[0, profile.rampStartY - anchors.frontY - 0.004, profile.rampStartZ - anchors.frontZ]}
          rotation={[0.16, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.24} metalness={0.82} />
        </RoundedBox>

        <group position={drumPos}>
          <RubberBandDrum channelW={channelW} discX={discX} bandLen={bandLen} drumRef={drumRef} />
        </group>
      </group>
    );
  }

  // Standalone elongated open-top 2-ball bay + pushed-forward flat rubber-band drum
  const drumPos: Vec3 = [0, 0.11, 0.8];

  return (
    <group position={[0, anchors.frontY, anchors.frontZ]}>
      {/* Elongated angled side containment walls + forward-angled drum stanchions */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * armX, 0, 0]}>
          <RoundedBox args={[0.056, 0.15, 0.11]} radius={0.015} smoothness={2} position={[0, -0.01, 0.03]} castShadow>
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
          </RoundedBox>

          {/* Taller standalone side containment wall keeping 2 full-size balls inside bay */}
          <RoundedBox
            args={[0.05, 0.195, 0.74]}
            radius={0.022}
            smoothness={3}
            position={[0, -0.075, 0.39]}
            rotation={[0.16, 0, 0]}
            castShadow
          >
            <meshPhysicalMaterial
              color={CAD_COLORS.manipulatorOrange}
              roughness={0.28}
              metalness={0.05}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
              envMapIntensity={0.85}
            />
          </RoundedBox>
          <RoundedBox
            args={[0.054, 0.028, 0.7]}
            radius={0.008}
            smoothness={2}
            position={[0, 0.026, 0.37]}
            rotation={[0.16, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
          </RoundedBox>

          {/* Forward-upward diagonal silver stanchion supporting pushed-forward drum */}
          <RoundedBox
            args={[0.048, 0.24, 0.084]}
            radius={0.014}
            smoothness={2}
            position={[0, 0.04, 0.715]}
            rotation={[0.93, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.8} />
          </RoundedBox>

          {/* Top drum bearing pillow block & hex shaft locknut */}
          <mesh position={[side * 0.022, drumPos[1], drumPos[2]]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.046, 0.046, 0.03, 16]} />
            <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.5} />
          </mesh>
          <mesh position={[side * 0.04, drumPos[1], drumPos[2]]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.012, 6]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Right-side compact cylindrical gearmotor + sunny-yellow drive belt running up-forward to drum */}
      <group position={[armX + 0.052, -0.025, 0.62]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.046, 0.046, 0.1, 16]} />
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
        </mesh>
        <RoundedBox
          args={[0.024, 0.054, 0.23]}
          radius={0.01}
          smoothness={2}
          position={[-0.012, 0.062, 0.09]}
          rotation={[-0.61, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
        </RoundedBox>
      </group>

      {/* Sloped lower intake ramp & brushed ground scoop lip with ball-sized throat gap */}
      <group>
        <RoundedBox
          args={[channelW - 0.04, 0.024, 0.76]}
          radius={0.008}
          smoothness={2}
          position={[0, -0.14, 0.39]}
          rotation={[0.25, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.44} metalness={0.42} />
        </RoundedBox>
        <RoundedBox
          args={[channelW - 0.03, 0.018, 0.09]}
          radius={0.006}
          smoothness={2}
          position={[0, -0.236, 0.79]}
          rotation={[0.14, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.24} metalness={0.82} />
        </RoundedBox>
        <RoundedBox
          args={[channelW + 0.08, 0.038, 0.052]}
          radius={0.012}
          smoothness={2}
          position={[0, 0.02, 0.06]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
        </RoundedBox>
      </group>

      {/* Standalone open-top ball holding backstop cradle behind the drum */}
      {!isPreview && topTool === 'none' && (
        <group position={[0, 0.005, 0.04]}>
          <RoundedBox args={[channelW - 0.02, 0.22, 0.038]} radius={0.014} smoothness={3} castShadow>
            <meshPhysicalMaterial
              color={CAD_COLORS.chassisWhite}
              roughness={0.28}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
            />
          </RoundedBox>
          <RoundedBox args={[channelW, 0.032, 0.046]} radius={0.01} smoothness={2} position={[0, 0.11, 0]}>
            <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
          </RoundedBox>
        </group>
      )}

      {/* Pushed-forward squirrel-cage flat rubber-band drum overhanging front tips */}
      <group position={drumPos}>
        <RubberBandDrum channelW={channelW} discX={discX} bandLen={bandLen} drumRef={drumRef} />
      </group>
    </group>
  );
}

// ── PUSHER PLOW (PASSIVE FRONT TOOL) ────────────────────────────────────────

export function DozerPlowMesh({ anchors }: { anchors: ChassisAnchors }) {
  const bladeWidth = anchors.bodyW + 0.34;

  return (
    <group position={[0, anchors.frontY, anchors.frontZ]}>
      <FrontMountHinge width={0.54} hingeZ={0.06} />

      {([-0.24, 0.24] as const).map((sx, idx) => (
        <group key={idx} position={[sx, -0.04, 0.13]} rotation={[0.34, 0, 0]}>
          <RoundedBox args={[0.08, 0.08, 0.24]} radius={0.02} smoothness={2} castShadow>
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </RoundedBox>
          <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.018, 6]} />
            <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.35} metalness={0.68} />
          </mesh>
        </group>
      ))}

      <group position={[0, -0.09, 0.14]}>
        <RoundedBox
          args={[bladeWidth, 0.31, 0.085]}
          radius={0.03}
          smoothness={4}
          position={[0, 0.02, 0.08]}
          rotation={[-0.22, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color={CAD_COLORS.manipulatorOrange}
            roughness={0.28}
            metalness={0.05}
            clearcoat={0.35}
            clearcoatRoughness={0.25}
            envMapIntensity={0.85}
          />
        </RoundedBox>

        <RoundedBox
          args={[bladeWidth - 0.06, 0.06, 0.095]}
          radius={0.02}
          smoothness={3}
          position={[0, 0.16, 0.048]}
          rotation={[-0.22, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
        </RoundedBox>

        <RoundedBox
          args={[bladeWidth + 0.02, 0.05, 0.105]}
          radius={0.015}
          smoothness={2}
          position={[0, -0.12, 0.115]}
          rotation={[-0.22, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </RoundedBox>

        {([-1, 1] as const).map((side) => {
          const wingX = side * (bladeWidth / 2 - 0.035);
          return (
            <group key={side} position={[wingX, 0, 0.38]}>
              <RoundedBox
                args={[0.07, 0.28, 0.56]}
                radius={0.02}
                smoothness={3}
                position={[0, 0.01, 0]}
                castShadow
                receiveShadow
              >
                <meshPhysicalMaterial
                  color={CAD_COLORS.manipulatorOrange}
                  roughness={0.28}
                  metalness={0.04}
                  clearcoat={0.35}
                  clearcoatRoughness={0.25}
                  envMapIntensity={0.85}
                />
              </RoundedBox>
              <RoundedBox
                args={[0.074, 0.048, 0.54]}
                radius={0.014}
                smoothness={2}
                position={[0, 0.15, 0]}
                castShadow
              >
                <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
              </RoundedBox>
              <RoundedBox
                args={[0.078, 0.046, 0.56]}
                radius={0.014}
                smoothness={2}
                position={[0, -0.12, 0]}
                castShadow
              >
                <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
              </RoundedBox>
            </group>
          );
        })}
      </group>
    </group>
  );
}

// ── MAGNETIC PICKER (OVERHEAD CRANE + TELESCOPING VERTICAL DROP ROD) ────────

function ElectromagnetDiscHead({
  position,
  pulseRingRef,
}: {
  position: [number, number, number];
  pulseRingRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}) {
  return (
    <group position={position}>
      {/* Top bright orange domed bell housing */}
      <mesh position={[0, 0.042, 0]} castShadow>
        <cylinderGeometry args={[0.125, 0.165, 0.045, 24]} />
        <meshPhysicalMaterial
          color={CAD_COLORS.manipulatorOrange}
          roughness={0.28}
          metalness={0.05}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
        />
      </mesh>

      {/* Outer dark anodized shroud skirt */}
      <mesh position={[0, 0.005, 0]} castShadow>
        <cylinderGeometry args={[0.172, 0.172, 0.032, 26]} />
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.5} />
      </mesh>

      {/* Prominent exposed wound copper electromagnet coil band */}
      <mesh position={[0, -0.015, 0]} castShadow>
        <cylinderGeometry args={[0.162, 0.162, 0.05, 26]} />
        <meshStandardMaterial color={CAD_COLORS.copperCoil} roughness={0.24} metalness={0.82} />
      </mesh>

      {/* Coil winding separator rib */}
      <mesh position={[0, -0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.163, 0.006, 8, 26]} />
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.55} />
      </mesh>

      {/* Bottom machined brushed-steel circular pole contact face */}
      <mesh position={[0, -0.044, 0]} castShadow>
        <cylinderGeometry args={[0.148, 0.148, 0.018, 24]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.2} metalness={0.88} envMapIntensity={1.0} />
      </mesh>

      {/* Sunny yellow bevel ring + glowing active magnet ring */}
      <mesh position={[0, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.168, 0.009, 10, 26]} />
        <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.32} />
      </mesh>
      <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.152, 0.008, 10, 26]} />
        <meshStandardMaterial
          ref={pulseRingRef}
          color={CAD_COLORS.sensorCyan}
          emissive={CAD_COLORS.sensorCyan}
          emissiveIntensity={0.6}
        />
      </mesh>
    </group>
  );
}

function TelescopingDropRodAssembly({
  topY,
  discY,
  z,
  pulseRingRef,
}: {
  topY: number;
  discY: number;
  z: number;
  pulseRingRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}) {
  const dropSpan = Math.max(0.2, topY - discY - 0.06);
  const outerLen = dropSpan * 0.56;
  const innerLen = dropSpan * 0.62;

  return (
    <group position={[0, 0, z]}>
      {/* Compact overhead winch / actuator pulley pod at front tip of horizontal boom */}
      <RoundedBox
        args={[0.17, 0.11, 0.16]}
        radius={0.024}
        smoothness={3}
        position={[0, topY + 0.03, 0]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
      </RoundedBox>
      <RoundedBox
        args={[0.12, 0.036, 0.11]}
        radius={0.012}
        smoothness={2}
        position={[0, topY + 0.095, 0]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
      </RoundedBox>

      {/* Upper outer telescoping sleeve + brushed locking collar ring */}
      <mesh position={[0, topY - outerLen / 2, 0]} castShadow>
        <cylinderGeometry args={[0.048, 0.048, outerLen, 18]} />
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.5} />
      </mesh>
      <mesh position={[0, topY - outerLen, 0]} castShadow>
        <cylinderGeometry args={[0.056, 0.056, 0.026, 18]} />
        <meshPhysicalMaterial
          color={CAD_COLORS.manipulatorOrange}
          roughness={0.28}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
        />
      </mesh>

      {/* Inner polished vertical piston rod descending down to the electromagnet disc */}
      <mesh position={[0, discY + 0.06 + innerLen / 2, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, innerLen, 16]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.2} metalness={0.86} envMapIntensity={1.0} />
      </mesh>
      {/* Top flange collar on the magnet disc */}
      <mesh position={[0, discY + 0.068, 0]} castShadow>
        <cylinderGeometry args={[0.054, 0.054, 0.024, 16]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
      </mesh>

      <ElectromagnetDiscHead position={[0, discY, 0]} pulseRingRef={pulseRingRef} />
    </group>
  );
}

export function MagneticPickerMesh({
  anchors,
  mountPosition,
  onLift = false,
  magnetLowered,
  magnetActive,
}: {
  anchors: ChassisAnchors;
  mountPosition?: Vec3;
  onLift?: boolean;
  magnetLowered?: boolean;
  magnetActive?: boolean;
}) {
  const pulseRingRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (pulseRingRef.current) {
      if (magnetActive === undefined) {
        pulseRingRef.current.emissiveIntensity =
          0.5 + Math.sin(clock.getElapsedTime() * 3.2) * 0.25;
      } else if (magnetActive) {
        pulseRingRef.current.emissiveIntensity =
          1.15 + Math.sin(clock.getElapsedTime() * 5.0) * 0.35;
      } else {
        pulseRingRef.current.emissiveIntensity = 0.12;
      }
    }
  });

  if (onLift && mountPosition) {
    // Paired with Linear Slide Lift: mount crane boom + drop rod directly onto carriage
    // using twin side gooseneck risers so the centered Color Sensor & Lift tower never clip.
    const boomLocalY = 0.56;
    const boomTipLocalZ = 0.38;
    const discLocalY = magnetLowered ? 0.262 : 0.42;

    return (
      <group position={[mountPosition[0], mountPosition[1], mountPosition[2]]}>
        <FrontMountHinge width={0.34} hingeZ={0.055} />

        {/* Twin outer gooseneck crane risers straddling the centered carriage sensor */}
        {([-0.135, 0.135] as const).map((gx) => (
          <group key={gx}>
            <RoundedBox
              args={[0.044, boomLocalY + 0.02, 0.056]}
              radius={0.012}
              smoothness={2}
              position={[gx, boomLocalY / 2, 0.05]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
            </RoundedBox>
            <RoundedBox
              args={[0.044, 0.056, boomTipLocalZ + 0.06]}
              radius={0.014}
              smoothness={2}
              position={[gx, boomLocalY, boomTipLocalZ / 2 + 0.02]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
            </RoundedBox>
          </group>
        ))}

        {/* Orange horizontal overhead crane spine */}
        <RoundedBox
          args={[0.24, 0.048, boomTipLocalZ]}
          radius={0.016}
          smoothness={3}
          position={[0, boomLocalY + 0.018, boomTipLocalZ / 2 + 0.04]}
          castShadow
        >
          <meshPhysicalMaterial
            color={CAD_COLORS.manipulatorOrange}
            roughness={0.28}
            clearcoat={0.35}
            clearcoatRoughness={0.25}
          />
        </RoundedBox>

        <TelescopingDropRodAssembly
          topY={boomLocalY}
          discY={discLocalY}
          z={boomTipLocalZ}
          pulseRingRef={pulseRingRef}
        />
      </group>
    );
  }

  // Standalone Gantry Crane mounted solidly onto the front-top chassis deck/lip
  const topY = anchors.chassisY + anchors.bodyH / 2;
  const mastZ = anchors.frontZ - 0.03;
  const mastHeight = 0.42;
  const boomTipLocalZ = 0.48;
  const restWorldDiscY = magnetLowered ? 0.492 : 0.69;
  const discLocalY = restWorldDiscY - topY;

  return (
    <group position={[0, topY, mastZ]}>
      {/* Deep teal front-top deck flange + front nose lip bracket */}
      <RoundedBox args={[0.34, 0.042, 0.11]} radius={0.014} smoothness={2} position={[0, 0.02, 0]} castShadow>
        <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
      </RoundedBox>
      <RoundedBox args={[0.3, 0.08, 0.04]} radius={0.012} smoothness={2} position={[0, -0.025, 0.045]} castShadow>
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
      </RoundedBox>

      {/* Twin vertical brushed aluminum gantry mast columns + center slate web + rear gusset */}
      {([-0.11, 0.11] as const).map((mx) => (
        <RoundedBox
          key={mx}
          args={[0.048, mastHeight, 0.068]}
          radius={0.012}
          smoothness={2}
          position={[mx, mastHeight / 2, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </RoundedBox>
      ))}
      <RoundedBox
        args={[0.17, mastHeight * 0.72, 0.036]}
        radius={0.01}
        smoothness={2}
        position={[0, mastHeight * 0.46, 0]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
      </RoundedBox>
      <RoundedBox
        args={[0.12, 0.24, 0.045]}
        radius={0.012}
        smoothness={2}
        position={[0, 0.12, -0.08]}
        rotation={[0.58, 0, 0]}
        castShadow
      >
        <meshPhysicalMaterial
          color={CAD_COLORS.manipulatorOrange}
          roughness={0.28}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
        />
      </RoundedBox>

      {/* Top mast shoulder collar */}
      <RoundedBox
        args={[0.3, 0.075, 0.12]}
        radius={0.018}
        smoothness={3}
        position={[0, mastHeight, 0]}
        castShadow
      >
        <meshPhysicalMaterial
          color={CAD_COLORS.manipulatorOrange}
          roughness={0.28}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
        />
      </RoundedBox>

      {/* Horizontal overhead gantry boom extending forward out over the pickup zone */}
      {([-0.085, 0.085] as const).map((bx) => (
        <RoundedBox
          key={bx}
          args={[0.044, 0.06, boomTipLocalZ + 0.08]}
          radius={0.014}
          smoothness={2}
          position={[bx, mastHeight, boomTipLocalZ / 2]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
        </RoundedBox>
      ))}
      <RoundedBox
        args={[0.24, 0.044, boomTipLocalZ + 0.04]}
        radius={0.014}
        smoothness={2}
        position={[0, mastHeight + 0.025, boomTipLocalZ / 2]}
        castShadow
      >
        <meshPhysicalMaterial
          color={CAD_COLORS.manipulatorOrange}
          roughness={0.28}
          clearcoat={0.35}
          clearcoatRoughness={0.25}
        />
      </RoundedBox>

      <TelescopingDropRodAssembly
        topY={mastHeight}
        discY={discLocalY}
        z={boomTipLocalZ}
        pulseRingRef={pulseRingRef}
      />
    </group>
  );
}

// ── CATAPULT LAUNCHER (3 BLACK RUBBER ROLLER STATIONS + STEEP REAR DROP CHUTE)

const CATAPULT_POCKET_DIVIDERS = [0] as const;

export function CatapultLauncherMesh({
  anchors,
  isPreview = false,
  intakeDirection = 1,
  catapultReady,
}: {
  anchors: ChassisAnchors;
  isPreview?: boolean;
  intakeDirection?: 1 | -1 | 0;
  catapultReady?: boolean;
}) {
  const armRef = useRef<THREE.Group>(null);
  const profile = getCatapultProfile(anchors);
  const {
    topY,
    channelW,
    railX,
    rampStartY,
    rampStartZ,
    crestFrontY,
    crestFrontZ,
    rampLen,
    rampAngleRad,
    normalY,
    normalZ,
    crestRearY,
    crestRearZ,
    rearExitY,
    rearExitZ,
    scoopY,
    scoopZ,
    transferStations,
  } = profile;

  const basketW = Math.max(0.92, Math.min(1.0, anchors.bodyW * 0.82));
  const armX = basketW / 2 + 0.025;
  const towerX = Math.max(0.415, armX + 0.055);
  const towerZ = (crestFrontZ + crestRearZ) / 2;
  const pivotY = 0.71;
  const pivotZ = towerZ + 0.04;
  const scoopLocalY = scoopY - topY;

  // Segment 1: Gentle ~29-31 deg upward ramp (short stub in thumbnail, full length in live CAD)
  const previewFraction = 0.44;
  const activeRampStartY = isPreview
    ? crestFrontY - (crestFrontY - rampStartY) * previewFraction
    : rampStartY;
  const activeRampStartZ = isPreview
    ? crestFrontZ + (rampStartZ - crestFrontZ) * previewFraction
    : rampStartZ;
  const activeRampLen = isPreview ? rampLen * previewFraction : rampLen;
  const rampMidY = (activeRampStartY + crestFrontY) / 2 - topY;
  const rampMidZ = (activeRampStartZ + crestFrontZ) / 2;

  // Segment 2: Smooth arch crest connecting front ramp crown to steep rear decline
  const crestSpanDy = crestRearY - crestFrontY;
  const crestSpanDzAbs = Math.max(0.05, crestFrontZ - crestRearZ);
  const crestLen = Math.hypot(crestSpanDy, crestSpanDzAbs);
  const crestMidY = (crestFrontY + crestRearY) / 2 - topY;
  const crestMidZ = (crestFrontZ + crestRearZ) / 2;
  const crestAngleX = -Math.atan2(crestSpanDy, crestSpanDzAbs);

  // Segment 3: Steep ~22-28 deg rear downward chute feeding directly into the rear-extended scoop
  const decDyAbs = Math.max(0.01, crestRearY - rearExitY);
  const decDzAbs = Math.max(0.1, crestRearZ - rearExitZ);
  const decLen = Math.hypot(decDyAbs, decDzAbs);
  const decMidY = (crestRearY + rearExitY) / 2 - topY;
  const decMidZ = (crestRearZ + rearExitZ) / 2;
  const decAngleX = -Math.atan2(decDyAbs, decDzAbs);

  // Cocked rearward throwing arm kinematics
  const armLen = Math.hypot(pivotY - scoopLocalY, pivotZ - scoopZ);
  const cockedAngle = -Math.atan2(pivotY - scoopLocalY, pivotZ - scoopZ);
  const bandLugT = 0.45;
  const lugY = pivotY + bandLugT * armLen * Math.sin(cockedAngle);
  const lugZ = pivotZ - bandLugT * armLen * Math.cos(cockedAngle);

  const [station1Pos, station2Pos, station3Pos] = transferStations;
  void normalY;
  void normalZ;

  useFrame(({ clock }, rawDelta) => {
    if (!armRef.current) return;
    if (catapultReady === undefined) {
      armRef.current.rotation.x = cockedAngle + Math.sin(clock.getElapsedTime() * 1.35) * 0.022;
      return;
    }
    const dt = Math.min(rawDelta, 0.05);
    const target = catapultReady ? cockedAngle : cockedAngle + 0.95;
    const speed = catapultReady ? 8 : 18;
    const alpha = 1 - Math.exp(-dt * speed);
    armRef.current.rotation.x += (target - armRef.current.rotation.x) * alpha;
  });

  return (
    <group position={[0, topY, 0]}>
      {/* Segment 1: Upward Front Ramp Deck + Rails */}
      <group position={[0, rampMidY, rampMidZ]} rotation={[rampAngleRad, 0, 0]}>
        <RoundedBox
          args={[channelW - 0.02, 0.024, activeRampLen + 0.04]}
          radius={0.008}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.44} metalness={0.42} />
        </RoundedBox>
        {([-railX, railX] as const).map((rx) => (
          <group key={rx} position={[rx, 0.045, 0]}>
            <RoundedBox args={[0.026, 0.105, activeRampLen + 0.02]} radius={0.008} smoothness={2} castShadow>
              <meshPhysicalMaterial
                color={CAD_COLORS.manipulatorOrange}
                roughness={0.28}
                clearcoat={0.35}
                clearcoatRoughness={0.25}
              />
            </RoundedBox>
            <RoundedBox args={[0.03, 0.02, activeRampLen]} radius={0.006} smoothness={2} position={[0, 0.054, 0]}>
              <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
            </RoundedBox>
          </group>
        ))}
      </group>

      {/* Station 1 (Lower Ramp Handoff): Black rubber compression wheels right behind main drum */}
      {!isPreview && (
        <BlackRubberTransferRow
          position={[station1Pos[0], station1Pos[1] - topY, station1Pos[2]]}
          rotationX={rampAngleRad}
          channelW={channelW}
          intakeDirection={intakeDirection}
        />
      )}

      {/* Station 2 (Mid-Ramp): Black rubber compression wheels evenly spaced up the incline */}
      <BlackRubberTransferRow
        position={[station2Pos[0], station2Pos[1] - topY, station2Pos[2]]}
        rotationX={rampAngleRad}
        channelW={channelW}
        intakeDirection={intakeDirection}
      />

      {/* Segment 2: Smooth Arch Crest Plate */}
      <group position={[0, crestMidY, crestMidZ]} rotation={[crestAngleX, 0, 0]}>
        <RoundedBox
          args={[channelW - 0.02, 0.024, crestLen + 0.04]}
          radius={0.008}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.44} metalness={0.42} />
        </RoundedBox>
        {([-railX, railX] as const).map((rx) => (
          <group key={rx} position={[rx, 0.045, 0]}>
            <RoundedBox args={[0.026, 0.1, crestLen + 0.03]} radius={0.008} smoothness={2} castShadow>
              <meshPhysicalMaterial
                color={CAD_COLORS.manipulatorOrange}
                roughness={0.28}
                clearcoat={0.35}
                clearcoatRoughness={0.25}
              />
            </RoundedBox>
            <RoundedBox args={[0.03, 0.02, crestLen + 0.01]} radius={0.006} smoothness={2} position={[0, 0.052, 0]}>
              <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
            </RoundedBox>
          </group>
        ))}
      </group>

      {/* Station 3 (Upper Crest): Black rubber compression wheels pushing balls onto steep rear chute */}
      <BlackRubberTransferRow
        position={[station3Pos[0], station3Pos[1] - topY, station3Pos[2]]}
        rotationX={0.14}
        channelW={channelW}
        intakeDirection={intakeDirection}
      />

      {/* Segment 3: Steep Downward Rear Chute (~22-28 deg) feeding straight into 3-Ball Scoop */}
      <group position={[0, decMidY, decMidZ]} rotation={[decAngleX, 0, 0]}>
        <RoundedBox
          args={[channelW - 0.02, 0.024, decLen + 0.03]}
          radius={0.008}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.44} metalness={0.42} />
        </RoundedBox>
        {([-railX, railX] as const).map((rx) => (
          <group key={rx} position={[rx, 0.045, 0]}>
            <RoundedBox args={[0.026, 0.1, decLen]} radius={0.008} smoothness={2} castShadow>
              <meshPhysicalMaterial
                color={CAD_COLORS.manipulatorOrange}
                roughness={0.28}
                clearcoat={0.35}
                clearcoatRoughness={0.25}
              />
            </RoundedBox>
            <RoundedBox args={[0.03, 0.02, decLen - 0.02]} radius={0.006} smoothness={2} position={[0, 0.052, 0]}>
              <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
            </RoundedBox>
          </group>
        ))}
        <RoundedBox
          args={[channelW - 0.02, 0.016, 0.06]}
          radius={0.006}
          smoothness={2}
          position={[0, 0.002, -decLen / 2 - 0.015]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.24} metalness={0.82} />
        </RoundedBox>
      </group>

      {/* Rear tail rubber bumper support bracket under the overhang scoop */}
      <group position={[0, scoopLocalY - 0.075, -anchors.bodyL / 2 - 0.01]}>
        <RoundedBox args={[basketW * 0.56, 0.034, 0.12]} radius={0.012} smoothness={2} castShadow>
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.48} />
        </RoundedBox>
        {([-0.14, 0.14] as const).map((px) => (
          <RoundedBox
            key={px}
            args={[0.08, 0.026, 0.08]}
            radius={0.01}
            smoothness={2}
            position={[px, 0.02, -0.02]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} />
          </RoundedBox>
        ))}
      </group>

      {/* Twin Outer Side Towers straddling the raised arch crest & Station 3 cleanly */}
      {([-towerX, towerX] as const).map((tx, idx) => (
        <group key={idx} position={[tx, 0, towerZ]}>
          <RoundedBox args={[0.09, 0.042, 0.34]} radius={0.014} smoothness={2} position={[0, 0.021, 0]} castShadow>
            <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
          </RoundedBox>
          <RoundedBox
            args={[0.048, 0.74, 0.056]}
            radius={0.012}
            smoothness={2}
            position={[0, 0.36, 0.095]}
            rotation={[0.14, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
          </RoundedBox>
          <RoundedBox
            args={[0.046, 0.74, 0.054]}
            radius={0.012}
            smoothness={2}
            position={[0, 0.36, -0.065]}
            rotation={[-0.2, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
          </RoundedBox>
          <RoundedBox args={[0.054, 0.048, 0.22]} radius={0.01} smoothness={2} position={[0, 0.34, 0.01]} castShadow>
            <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
          </RoundedBox>
          <RoundedBox args={[0.072, 0.072, 0.088]} radius={0.016} smoothness={2} position={[0, pivotY, 0.04]} castShadow>
            <meshPhysicalMaterial color={CAD_COLORS.manipulatorOrange} roughness={0.28} clearcoat={0.35} />
          </RoundedBox>
          <RoundedBox
            args={[0.044, 0.14, 0.052]}
            radius={0.012}
            smoothness={2}
            position={[0, pivotY + 0.06, 0.095]}
            rotation={[-0.58, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
          </RoundedBox>
          <mesh position={[idx === 0 ? 0.036 : -0.036, 0.72, 0.14]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.045, 12]} />
            <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
          </mesh>
        </group>
      ))}

      {/* Upper Horizontal Pivot Axle + Forward Padded High-Arc Launch-Stop Bar */}
      <mesh position={[0, pivotY, pivotZ]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.026, 0.026, towerX * 2 + 0.08, 16]} />
        <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.28} metalness={0.82} />
      </mesh>
      <mesh position={[0, pivotY + 0.11, pivotZ + 0.12]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, towerX * 2 + 0.06, 14]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
      </mesh>
      <RoundedBox
        args={[towerX * 2 - 0.08, 0.064, 0.072]}
        radius={0.018}
        smoothness={3}
        position={[0, pivotY + 0.11, pivotZ + 0.12]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} />
      </RoundedBox>

      {/* Stretched Flat Elastic Latex/Yellow Tension Bands hooked between forward tower pegs & throwing arm */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <TensionBand
            flat
            width={0.024}
            thickness={0.005}
            start={[side * (towerX - 0.025), 0.72, pivotZ + 0.12]}
            end={[side * armX, lugY, lugZ]}
            color={CAD_COLORS.latexBand}
          />
          <TensionBand
            flat
            width={0.02}
            thickness={0.0045}
            start={[side * (towerX - 0.025), 0.69, pivotZ + 0.1]}
            end={[side * armX, lugY - 0.02, lugZ - 0.02]}
            color={CAD_COLORS.sunnyYellow}
          />
        </group>
      ))}

      {/* Compact right-flank slip-gear winch motor */}
      <group position={[towerX + 0.052, 0.29, towerZ - 0.04]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.048, 0.048, 0.1, 16]} />
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[-0.035, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.024, 16]} />
          <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
        </mesh>
        <RoundedBox
          args={[0.024, 0.042, 0.18]}
          radius={0.008}
          smoothness={2}
          position={[-0.038, 0.05, -0.05]}
          rotation={[0.45, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
        </RoundedBox>
      </group>

      {/* Lowered Cocked Rearward Throwing Arm + Rear-Extended Wide 3-Ball Scoop Cradle */}
      <group ref={armRef} position={[0, pivotY, pivotZ]} rotation={[cockedAngle, 0, 0]}>
        {([-armX, armX] as const).map((ax) => (
          <RoundedBox
            key={ax}
            args={[0.036, 0.048, armLen]}
            radius={0.01}
            smoothness={2}
            position={[ax, 0, -armLen / 2]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.26} metalness={0.82} />
          </RoundedBox>
        ))}

        {/* Rear structural arm cross-brace positioned behind the scoop */}
        <RoundedBox
          args={[armX * 2 + 0.04, 0.04, 0.046]}
          radius={0.01}
          smoothness={2}
          position={[0, 0, -armLen + 0.04]}
          castShadow
        >
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
        </RoundedBox>

        {/* Wide Contoured 3-Ball Scoop Cradle aligned right at the exit lip of the bridge chute */}
        <group position={[0, -0.02, -armLen]} rotation={[-cockedAngle - 0.07, 0, 0]}>
          {/* Bright orange deep scoop floor pan */}
          <RoundedBox
            args={[basketW, 0.036, 0.34]}
            radius={0.016}
            smoothness={3}
            position={[0, -0.02, 0]}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial
              color={CAD_COLORS.manipulatorOrange}
              roughness={0.28}
              metalness={0.05}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
            />
          </RoundedBox>

          {/* Curved flared rear retention wall + sunny yellow rim */}
          <RoundedBox
            args={[basketW, 0.175, 0.04]}
            radius={0.014}
            smoothness={3}
            position={[0, 0.06, -0.155]}
            rotation={[-0.24, 0, 0]}
            castShadow
          >
            <meshPhysicalMaterial
              color={CAD_COLORS.manipulatorOrange}
              roughness={0.28}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
            />
          </RoundedBox>
          <RoundedBox
            args={[basketW + 0.02, 0.03, 0.044]}
            radius={0.01}
            smoothness={2}
            position={[0, 0.145, -0.175]}
            rotation={[-0.24, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
          </RoundedBox>

          {/* Left & Right satin-white cheek side walls with deep-teal top trim */}
          {([-basketW / 2 + 0.02, basketW / 2 - 0.02] as const).map((wx) => (
            <group key={wx} position={[wx, 0.055, 0]}>
              <RoundedBox args={[0.036, 0.155, 0.34]} radius={0.012} smoothness={2} castShadow>
                <meshPhysicalMaterial
                  color={CAD_COLORS.chassisWhite}
                  roughness={0.28}
                  clearcoat={0.35}
                  clearcoatRoughness={0.25}
                />
              </RoundedBox>
              <RoundedBox args={[0.044, 0.026, 0.35]} radius={0.008} smoothness={2} position={[0, 0.08, 0]}>
                <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
              </RoundedBox>
            </group>
          ))}

          {/* Low open front entry lip catching balls cleanly from center bridge chute */}
          <RoundedBox
            args={[basketW - 0.06, 0.052, 0.032]}
            radius={0.01}
            smoothness={2}
            position={[0, 0.004, 0.16]}
            rotation={[0.42, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.32} />
          </RoundedBox>

          {/* Twin internal teal divider ribs forming 3 clear side-by-side ball pockets */}
          {CATAPULT_POCKET_DIVIDERS.map((dx) => (
            <RoundedBox
              key={dx}
              args={[0.022, 0.072, 0.28]}
              radius={0.008}
              smoothness={2}
              position={[dx, 0.02, -0.01]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.36} metalness={0.14} />
            </RoundedBox>
          ))}
        </group>
      </group>
    </group>
  );
}

// ── LINEAR SLIDE LIFT (FRONT-BULKHEAD TOWER + LEVEL 0 GROUND-PICKUP) ────────

export function LinearSlideLiftMesh({
  anchors,
  liftOffsetY = 0,
}: {
  anchors: ChassisAnchors;
  liftOffsetY?: number;
}) {
  const topY = anchors.chassisY + anchors.bodyH / 2;
  const carriagePos = getLiftCarriageMount(anchors);
  const activeCarriageY = carriagePos[1] + liftOffsetY;
  const railZ = anchors.frontZ + 0.03;
  const railBottomY = 0.15;
  const railTopY = topY + 0.74;
  const railHeight = railTopY - railBottomY;
  const railCenterY = (railBottomY + railTopY) / 2;

  return (
    <group>
      {/* Front bulkhead mounting collar anchoring vertical tower directly to chassis nose */}
      <RoundedBox
        args={[0.48, 0.14, 0.07]}
        radius={0.016}
        smoothness={3}
        position={[0, anchors.frontY + 0.02, anchors.frontZ - 0.01]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
      </RoundedBox>

      {/* Twin front vertical brushed aluminum extrusion rails + nested Stage-2 dark rails */}
      {([-0.19, 0.19] as const).map((lx, idx) => (
        <group key={idx}>
          <RoundedBox
            args={[0.056, railHeight, 0.056]}
            radius={0.012}
            smoothness={2}
            position={[lx, railCenterY, railZ]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </RoundedBox>
          {/* Inner Stage-2 anodized extension rail */}
          <RoundedBox
            args={[0.036, railHeight * 0.74, 0.036]}
            radius={0.008}
            smoothness={2}
            position={[lx * 0.72, topY + 0.42, railZ + 0.038]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.45} />
          </RoundedBox>
        </group>
      ))}

      {/* Twin angled rear support struts bracing tower cleanly onto top chassis deck */}
      {([-0.2, 0.2] as const).map((sx, idx) => (
        <group key={idx}>
          <RoundedBox
            args={[0.044, 0.5, 0.048]}
            radius={0.012}
            smoothness={2}
            position={[sx, topY + 0.19, railZ - 0.18]}
            rotation={[0.72, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} />
          </RoundedBox>
          <RoundedBox
            args={[0.08, 0.036, 0.1]}
            radius={0.01}
            smoothness={2}
            position={[sx, topY + 0.018, railZ - 0.34]}
            castShadow
          >
            <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
          </RoundedBox>
        </group>
      ))}

      {/* Horizontal mid & top tower cross-braces */}
      <RoundedBox
        args={[0.42, 0.044, 0.06]}
        radius={0.012}
        smoothness={2}
        position={[0, topY + 0.32, railZ]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.38} metalness={0.48} />
      </RoundedBox>

      {/* Top teal pulley cap + sunny yellow idler pulley */}
      <RoundedBox
        args={[0.44, 0.056, 0.078]}
        radius={0.014}
        smoothness={2}
        position={[0, railTopY + 0.02, railZ + 0.01]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.chassisTeal} roughness={0.34} metalness={0.14} />
      </RoundedBox>
      <mesh position={[0, railTopY + 0.055, railZ + 0.03]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.036, 0.036, 0.048, 16]} />
        <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
      </mesh>

      {/* Tension cord running down to carriage */}
      <mesh position={[0, (activeCarriageY + railTopY + 0.05) / 2, railZ + 0.048]}>
        <cylinderGeometry args={[0.006, 0.006, Math.max(0.04, railTopY - activeCarriageY), 8]} />
        <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.4} />
      </mesh>

      {/* Base winch motor + yellow cable spool on front deck */}
      <group position={[0, topY + 0.065, railZ - 0.14]}>
        <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.16, 16]} />
          <meshStandardMaterial color={CAD_COLORS.anodizedSlate} roughness={0.4} metalness={0.48} />
        </mesh>
        <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.046, 0.046, 0.075, 16]} />
          <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
        </mesh>
      </group>

      {/* Clearcoat orange front sliding carriage plate positioned at active lift level */}
      <group position={[carriagePos[0], activeCarriageY, carriagePos[2] - 0.045]}>
        <RoundedBox args={[0.42, 0.16, 0.055]} radius={0.018} smoothness={3} castShadow>
          <meshPhysicalMaterial
            color={CAD_COLORS.manipulatorOrange}
            roughness={0.28}
            metalness={0.05}
            clearcoat={0.35}
            clearcoatRoughness={0.25}
          />
        </RoundedBox>
        {/* 4 linear guide rollers gripping vertical rails */}
        {([-0.19, 0.19] as const).map((rx) =>
          ([-0.05, 0.05] as const).map((ry) => (
            <mesh key={`${rx}-${ry}`} position={[rx, ry, -0.025]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.024, 14]} />
              <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.65} />
            </mesh>
          ))
        )}
      </group>
    </group>
  );
}
