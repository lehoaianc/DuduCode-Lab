import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type * as THREE from 'three';
import { CAD_COLORS, type ChassisAnchors } from './mountGeometry';

const GRIP_TREAD_ANGLES = Array.from({ length: 10 }, (_, idx) => (idx / 10) * Math.PI * 2);
const SPOKE_ANGLES = Array.from({ length: 5 }, (_, idx) => (idx / 5) * Math.PI * 2);
const MECANUM_ROLLER_ANGLES = Array.from({ length: 8 }, (_, idx) => (idx / 8) * Math.PI * 2);

function GripWheelUnit({
  position,
  side,
  wheelRef,
}: {
  position: [number, number, number];
  side: -1 | 1;
  wheelRef: (el: THREE.Group | null) => void;
}) {
  return (
    <group position={position}>
      {/* Steel axle shaft connecting into chassis */}
      <mesh position={[-side * 0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.24, 14]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </mesh>

      <group ref={wheelRef}>
        {/* Matte dark rubber tire */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.31, 0.31, 0.18, 24]} />
          <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
        </mesh>

        {/* Radial matte rubber tread ribs */}
        {GRIP_TREAD_ANGLES.map((angle, idx) => (
          <mesh
            key={idx}
            position={[0, Math.cos(angle) * 0.305, Math.sin(angle) * 0.305]}
            rotation={[angle, 0, 0]}
            castShadow
          >
            <boxGeometry args={[0.185, 0.035, 0.055]} />
            <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
          </mesh>
        ))}

        {/* Satin blue anodized wheel hub */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.195, 22]} />
          <meshStandardMaterial color={CAD_COLORS.movementBlue} roughness={0.3} metalness={0.28} />
        </mesh>

        {/* White spoke ribs */}
        {SPOKE_ANGLES.map((angle, idx) => (
          <mesh
            key={idx}
            position={[side * 0.095, Math.cos(angle) * 0.11, Math.sin(angle) * 0.11]}
            rotation={[angle, 0, 0]}
          >
            <boxGeometry args={[0.02, 0.13, 0.032]} />
            <meshStandardMaterial color={CAD_COLORS.chassisWhite} roughness={0.32} />
          </mesh>
        ))}

        {/* Center brushed axle cap + dark lug locknut */}
        <mesh position={[side * 0.095, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.058, 0.058, 0.028, 16]} />
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </mesh>
        <mesh position={[side * 0.111, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.012, 6]} />
          <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.35} metalness={0.65} />
        </mesh>
      </group>
    </group>
  );
}

export function GripWheelsMesh({
  anchors,
  wheelSpeedMps,
}: {
  anchors: ChassisAnchors;
  wheelSpeedMps?: number;
}) {
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const wheelPositions: readonly { pos: [number, number, number]; side: -1 | 1 }[] = [
    { pos: [-anchors.wheelX, 0.32, anchors.wheelZ], side: -1 },
    { pos: [anchors.wheelX, 0.32, anchors.wheelZ], side: 1 },
    { pos: [-anchors.wheelX, 0.32, -anchors.wheelZ], side: -1 },
    { pos: [anchors.wheelX, 0.32, -anchors.wheelZ], side: 1 },
  ];

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rate =
      wheelSpeedMps === undefined
        ? 0.55
        : Math.abs(wheelSpeedMps) < 0.01
          ? 0
          : wheelSpeedMps * 8.5;
    if (rate === 0) return;
    for (const wheel of wheelRefs.current) {
      if (wheel) wheel.rotation.x += dt * rate;
    }
  });

  return (
    <group>
      {wheelPositions.map((wp, index) => (
        <GripWheelUnit
          key={index}
          position={wp.pos}
          side={wp.side}
          wheelRef={(el) => {
            wheelRefs.current[index] = el;
          }}
        />
      ))}
    </group>
  );
}

function MecanumWheelUnit({
  position,
  side,
  rollerSign,
  wheelRef,
}: {
  position: [number, number, number];
  side: -1 | 1;
  rollerSign: -1 | 1;
  wheelRef: (el: THREE.Group | null) => void;
}) {
  return (
    <group position={position}>
      {/* Brushed steel axle shaft */}
      <mesh position={[-side * 0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.24, 14]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </mesh>

      <group ref={wheelRef}>
        {/* Inner structural drum */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.21, 0.21, 0.18, 22]} />
          <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.78} metalness={0.1} />
        </mesh>

        {/* Twin satin blue anodized side rim plates */}
        {([-0.088, 0.088] as const).map((rx, idx) => (
          <mesh key={idx} position={[rx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.028, 22]} />
            <meshStandardMaterial color={CAD_COLORS.movementBlue} roughness={0.3} metalness={0.28} />
          </mesh>
        ))}

        {/* 8 distinct 45-degree angled Mecanum rollers */}
        {MECANUM_ROLLER_ANGLES.map((angle, idx) => {
          const isYellow = idx % 2 === 0;
          return (
            <group
              key={idx}
              position={[0, Math.cos(angle) * 0.255, Math.sin(angle) * 0.255]}
              rotation={[angle, 0, 0]}
            >
              <mesh rotation={[0, rollerSign * (Math.PI / 4), Math.PI / 2]} castShadow>
                <capsuleGeometry args={[0.048, 0.11, 6, 12]} />
                <meshStandardMaterial
                  color={isYellow ? CAD_COLORS.sunnyYellow : CAD_COLORS.rubberTread}
                  roughness={isYellow ? 0.34 : 0.86}
                  metalness={isYellow ? 0.08 : 0.02}
                  envMapIntensity={isYellow ? 0.85 : 0.55}
                />
              </mesh>
            </group>
          );
        })}

        {/* Brushed outer hub cap + hex locknut */}
        <mesh position={[side * 0.105, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.068, 0.068, 0.026, 16]} />
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </mesh>
        <mesh position={[side * 0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.028, 0.028, 0.012, 6]} />
          <meshStandardMaterial color={CAD_COLORS.steelDark} roughness={0.35} metalness={0.65} />
        </mesh>
      </group>
    </group>
  );
}

export function MecanumWheelsMesh({
  anchors,
  wheelSpeedMps,
}: {
  anchors: ChassisAnchors;
  wheelSpeedMps?: number;
}) {
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const wheelConfigs: readonly {
    pos: [number, number, number];
    side: -1 | 1;
    rollerSign: -1 | 1;
  }[] = [
    { pos: [-anchors.wheelX, 0.32, anchors.wheelZ], side: -1, rollerSign: 1 },
    { pos: [anchors.wheelX, 0.32, anchors.wheelZ], side: 1, rollerSign: -1 },
    { pos: [-anchors.wheelX, 0.32, -anchors.wheelZ], side: -1, rollerSign: -1 },
    { pos: [anchors.wheelX, 0.32, -anchors.wheelZ], side: 1, rollerSign: 1 },
  ];

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rate =
      wheelSpeedMps === undefined
        ? 0.45
        : Math.abs(wheelSpeedMps) < 0.01
          ? 0
          : wheelSpeedMps * 8.5;
    if (rate === 0) return;
    for (const wheel of wheelRefs.current) {
      if (wheel) wheel.rotation.x += dt * rate;
    }
  });

  return (
    <group>
      {wheelConfigs.map((cfg, index) => (
        <MecanumWheelUnit
          key={index}
          position={cfg.pos}
          side={cfg.side}
          rollerSign={cfg.rollerSign}
          wheelRef={(el) => {
            wheelRefs.current[index] = el;
          }}
        />
      ))}
    </group>
  );
}

const ROAD_WHEEL_FACTORS = [-0.28, 0, 0.28] as const;

export function TankTreadsMesh({
  anchors,
  wheelSpeedMps,
}: {
  anchors: ChassisAnchors;
  wheelSpeedMps?: number;
}) {
  const sprocketRefs = useRef<(THREE.Group | null)[]>([]);
  const trackLength = anchors.trackLength;
  const endOffsetZ = trackLength / 2 - 0.22;
  const cleatCount = Math.floor(trackLength / 0.14);
  const cleatOffsets = Array.from(
    { length: cleatCount },
    (_, i) => -endOffsetZ + (i / Math.max(cleatCount - 1, 1)) * (endOffsetZ * 2)
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rate =
      wheelSpeedMps === undefined
        ? 0.6
        : Math.abs(wheelSpeedMps) < 0.01
          ? 0
          : wheelSpeedMps * 8.5;
    if (rate === 0) return;
    for (const sp of sprocketRefs.current) {
      if (sp) sp.rotation.x += dt * rate;
    }
  });

  let refIdx = 0;

  return (
    <group>
      {([-1, 1] as const).map((side) => {
        const x = side * anchors.wheelX;
        return (
          <group key={side} position={[x, 0.24, 0]}>
            {/* Brushed metal mounting brackets plugging cleanly into subframe axle collars */}
            {([-anchors.wheelZ, anchors.wheelZ] as const).map((bz) => (
              <mesh key={bz} position={[-side * 0.12, 0.08, bz]} castShadow>
                <boxGeometry args={[0.24, 0.1, 0.11]} />
                <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
              </mesh>
            ))}

            {/* Continuous matte rubber caterpillar track belt */}
            <RoundedBox
              args={[0.22, 0.46, trackLength - 0.44]}
              radius={0.04}
              smoothness={3}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
            </RoundedBox>
            {([-1, 1] as const).map((endSign) => (
              <mesh
                key={endSign}
                position={[0, 0, endSign * endOffsetZ]}
                rotation={[0, 0, Math.PI / 2]}
                castShadow
                receiveShadow
              >
                <cylinderGeometry args={[0.23, 0.23, 0.22, 20]} />
                <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
              </mesh>
            ))}

            {/* Top & bottom matte rubber track cleats */}
            {cleatOffsets.map((cz, ci) => (
              <group key={ci}>
                <mesh position={[0, 0.235, cz]}>
                  <boxGeometry args={[0.23, 0.025, 0.045]} />
                  <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
                </mesh>
                <mesh position={[0, -0.225, cz]}>
                  <boxGeometry args={[0.23, 0.025, 0.045]} />
                  <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
                </mesh>
              </group>
            ))}

            {/* Satin blue anodized armored bogie side rail */}
            <RoundedBox
              args={[0.25, 0.18, trackLength - 0.28]}
              radius={0.045}
              smoothness={4}
              position={[0, 0.02, 0]}
              castShadow
            >
              <meshStandardMaterial color={CAD_COLORS.movementBlue} roughness={0.3} metalness={0.28} />
            </RoundedBox>

            {/* Front & rear drive sprockets */}
            {([-1, 1] as const).map((endSign) => {
              const currentIdx = refIdx++;
              return (
                <group
                  key={endSign}
                  position={[side * 0.02, 0, endSign * endOffsetZ]}
                  ref={(el) => {
                    sprocketRefs.current[currentIdx] = el;
                  }}
                >
                  <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.16, 0.16, 0.23, 14]} />
                    <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
                  </mesh>
                  <mesh position={[side * 0.11, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.065, 0.065, 0.03, 6]} />
                    <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
                  </mesh>
                </group>
              );
            })}

            {/* Lower road wheels */}
            {ROAD_WHEEL_FACTORS.map((factor, wi) => (
              <mesh
                key={wi}
                position={[side * 0.02, -0.05, factor * trackLength]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.1, 0.1, 0.235, 14]} />
                <meshStandardMaterial color={CAD_COLORS.movementLight} roughness={0.35} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/**
 * Single-hero Grip Wheel assembly centered at [0, 0, 0] for live 3D workbench previews.
 */
export function SingleGripWheelPreviewMesh() {
  const wheelRef = useRef<THREE.Group | null>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (wheelRef.current) wheelRef.current.rotation.x += dt * 0.7;
  });

  return (
    <GripWheelUnit
      position={[0, 0, 0]}
      side={1}
      wheelRef={(el) => {
        wheelRef.current = el;
      }}
    />
  );
}

/**
 * Single-hero Mecanum Wheel assembly centered at [0, 0, 0] for live 3D workbench previews.
 */
export function SingleMecanumWheelPreviewMesh() {
  const wheelRef = useRef<THREE.Group | null>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (wheelRef.current) wheelRef.current.rotation.x += dt * 0.6;
  });

  return (
    <MecanumWheelUnit
      position={[0, 0, 0]}
      side={1}
      rollerSign={1}
      wheelRef={(el) => {
        wheelRef.current = el;
      }}
    />
  );
}

/**
 * Single-hero Tank Track Pod centered at [0, 0, 0] for live 3D workbench previews.
 */
export function SingleTankTreadPreviewMesh() {
  const sprocketRefs = useRef<(THREE.Group | null)[]>([]);
  const trackLength = 1.24;
  const endOffsetZ = trackLength / 2 - 0.22;
  const cleatCount = Math.floor(trackLength / 0.14);
  const cleatOffsets = Array.from(
    { length: cleatCount },
    (_, i) => -endOffsetZ + (i / Math.max(cleatCount - 1, 1)) * (endOffsetZ * 2)
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    for (const sp of sprocketRefs.current) {
      if (sp) sp.rotation.x += dt * 0.75;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {([-0.28, 0.28] as const).map((bz) => (
        <mesh key={bz} position={[-0.11, 0.08, bz]} castShadow>
          <boxGeometry args={[0.2, 0.1, 0.12]} />
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </mesh>
      ))}

      <RoundedBox
        args={[0.22, 0.46, trackLength - 0.44]}
        radius={0.04}
        smoothness={3}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.92} metalness={0.02} />
      </RoundedBox>
      {([-1, 1] as const).map((endSign) => (
        <mesh
          key={endSign}
          position={[0, 0, endSign * endOffsetZ]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.23, 0.23, 0.22, 20]} />
          <meshStandardMaterial color={CAD_COLORS.rubberDark} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
        </mesh>
      ))}

      {cleatOffsets.map((cz, ci) => (
        <group key={ci}>
          <mesh position={[0, 0.235, cz]}>
            <boxGeometry args={[0.23, 0.025, 0.045]} />
            <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
          </mesh>
          <mesh position={[0, -0.225, cz]}>
            <boxGeometry args={[0.23, 0.025, 0.045]} />
            <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
          </mesh>
        </group>
      ))}

      <RoundedBox
        args={[0.25, 0.18, trackLength - 0.28]}
        radius={0.045}
        smoothness={4}
        position={[0, 0.02, 0]}
        castShadow
      >
        <meshStandardMaterial color={CAD_COLORS.movementBlue} roughness={0.3} metalness={0.28} />
      </RoundedBox>

      {([-1, 1] as const).map((endSign, idx) => (
        <group
          key={endSign}
          position={[0.02, 0, endSign * endOffsetZ]}
          ref={(el) => {
            sprocketRefs.current[idx] = el;
          }}
        >
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.23, 14]} />
            <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
          </mesh>
          <mesh position={[0.11, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.03, 6]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </mesh>
        </group>
      ))}

      {ROAD_WHEEL_FACTORS.map((factor, wi) => (
        <mesh
          key={wi}
          position={[0.02, -0.05, factor * trackLength]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.1, 0.1, 0.235, 14]} />
          <meshStandardMaterial color={CAD_COLORS.movementLight} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

// ── OMNI WHEELS (90-DEGREE CROSS ROLLERS) ───────────────────────────────────

const OMNI_ROLLER_ANGLES = Array.from({ length: 10 }, (_, idx) => (idx / 10) * Math.PI * 2);

function OmniWheelUnit({
  position,
  side,
  wheelRef,
}: {
  position: [number, number, number];
  side: -1 | 1;
  wheelRef: (el: THREE.Group | null) => void;
}) {
  return (
    <group position={position}>
      <mesh position={[-side * 0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.24, 14]} />
        <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
      </mesh>

      <group ref={wheelRef}>
        {/* Dual brushed aluminum rim plates */}
        {([-0.058, 0.058] as const).map((rx, idx) => (
          <mesh key={idx} position={[rx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 0.026, 22]} />
            <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
          </mesh>
        ))}

        {/* Satin blue anodized inner hub */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.175, 0.175, 0.16, 20]} />
          <meshStandardMaterial color={CAD_COLORS.movementBlue} roughness={0.3} metalness={0.28} />
        </mesh>

        {/* 10 perpendicular 90-degree matte rubber cross rollers on sunny yellow pins */}
        {OMNI_ROLLER_ANGLES.map((angle, idx) => (
          <group
            key={idx}
            position={[0, Math.cos(angle) * 0.265, Math.sin(angle) * 0.265]}
            rotation={[angle, 0, 0]}
          >
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.055, 0.06, 6, 12]} />
              <meshStandardMaterial color={CAD_COLORS.rubberTread} roughness={0.86} metalness={0.02} envMapIntensity={0.55} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.016, 0.016, 0.17, 10]} />
              <meshStandardMaterial color={CAD_COLORS.sunnyYellow} roughness={0.34} />
            </mesh>
          </group>
        ))}

        {/* Brushed outer hub cap */}
        <mesh position={[side * 0.088, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.062, 0.062, 0.026, 16]} />
          <meshStandardMaterial color={CAD_COLORS.silverMetal} roughness={0.28} metalness={0.78} envMapIntensity={1.0} />
        </mesh>
      </group>
    </group>
  );
}

export function OmniWheelsMesh({
  anchors,
  wheelSpeedMps,
}: {
  anchors: ChassisAnchors;
  wheelSpeedMps?: number;
}) {
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const wheelPositions: readonly { pos: [number, number, number]; side: -1 | 1 }[] = [
    { pos: [-anchors.wheelX, 0.32, anchors.wheelZ], side: -1 },
    { pos: [anchors.wheelX, 0.32, anchors.wheelZ], side: 1 },
    { pos: [-anchors.wheelX, 0.32, -anchors.wheelZ], side: -1 },
    { pos: [anchors.wheelX, 0.32, -anchors.wheelZ], side: 1 },
  ];

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rate =
      wheelSpeedMps === undefined
        ? 0.65
        : Math.abs(wheelSpeedMps) < 0.01
          ? 0
          : wheelSpeedMps * 8.5;
    if (rate === 0) return;
    for (const wheel of wheelRefs.current) {
      if (wheel) wheel.rotation.x += dt * rate;
    }
  });

  return (
    <group>
      {wheelPositions.map((wp, index) => (
        <OmniWheelUnit
          key={index}
          position={wp.pos}
          side={wp.side}
          wheelRef={(el) => {
            wheelRefs.current[index] = el;
          }}
        />
      ))}
    </group>
  );
}

export function SingleOmniWheelPreviewMesh() {
  const wheelRef = useRef<THREE.Group | null>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (wheelRef.current) wheelRef.current.rotation.x += dt * 0.7;
  });

  return (
    <OmniWheelUnit
      position={[0, 0, 0]}
      side={1}
      wheelRef={(el) => {
        wheelRef.current = el;
      }}
    />
  );
}
