import { useEffect, useMemo } from 'react';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  PART_CATALOG,
  getColorSensorSampleLocalM,
  getLineFollowerLocalM,
  type ArenaObject,
  type CargoBallSnapshot,
  type GhostWaypoint,
  type ProjectileSnapshot,
  type RobotConfig,
  type RobotSnapshot,
  type SensorColor,
  type SensorReadingsSnapshot,
} from '../engine';
import {
  CATAPULT_BASKET_HEIGHT,
  ELEVATED_GOAL_HEIGHTS,
  LOW_BARRIER_HEIGHT,
  WALL_HEIGHT,
  getRobotRotateHandleWorld,
  headingRadToThreeRotY,
  ROBOT_CAD_SCALE,
  worldTo3D,
} from './arena3DMath';
import { CHASSIS_ANCHORS, getCatapultProfile, getLiftOffsetCad } from '../cad/parts/mountGeometry';
import {
  FIELD_ELEMENT_CATALOG,
  type ElementColor,
  type FieldElement,
  type FieldElementType,
  type FieldLayout,
} from './fieldTypes';
import { getElementPhysicalHeightM, type PlacementReason } from './fieldPlacement';

const PIECE_HEX: Readonly<Record<Exclude<SensorColor, 'none'>, { main: string; rim: string }>> = {
  red: { main: '#EF4444', rim: '#991B1B' },
  blue: { main: '#2563EB', rim: '#1E3A8A' },
  yellow: { main: '#F59E0B', rim: '#92400E' },
  black: { main: '#18181B', rim: '#09090B' },
};

const UP_VEC = new THREE.Vector3(0, 1, 0);

function useHazardStripeTexture() {
  const tex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1E293B';
    for (let x = -64; x < 320; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x - 16, 64);
      ctx.lineTo(x - 32, 64);
      ctx.closePath();
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }, []);

  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

function useGoalBadgeTexture(tier: 1 | 2) {
  const tex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#F6FAF8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 112, 112);

    ctx.fillStyle = '#0F766E';
    ctx.font = '800 48px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`L${tier}`, 64, 66);

    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [tier]);

  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

function useCurveRibbonGeometry(radiusM: number, widthM: number) {
  const geom = useMemo(() => {
    const segments = 24;
    const rIn = Math.max(0.05, radiusM - widthM / 2);
    const rOut = radiusM + widthM / 2;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = (i / segments) * (Math.PI / 2);
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      // Local world (lx, ly) mapped to Three (lx, 0.0095, -ly)
      positions.push(-radiusM / 2 + rIn * cos, 0.0095, radiusM / 2 - rIn * sin);
      positions.push(-radiusM / 2 + rOut * cos, 0.0095, radiusM / 2 - rOut * sin);
      normals.push(0, 1, 0, 0, 1, 0);
    }

    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setIndex(indices);
    return g;
  }, [radiusM, widthM]);

  useEffect(() => () => geom.dispose(), [geom]);
  return geom;
}

function CurveLineMesh({
  position,
  rotationY,
  radiusM,
  opacity = 1,
}: {
  position: [number, number, number];
  rotationY: number;
  radiusM: number;
  opacity?: number;
}) {
  const geom = useCurveRibbonGeometry(radiusM, 0.06);
  return (
    <mesh position={position} rotation={[0, rotationY, 0]} geometry={geom} receiveShadow>
      <meshStandardMaterial
        color="#18181B"
        roughness={0.85}
        side={THREE.DoubleSide}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  );
}

function ElevatedGoalMesh({
  el,
  position,
  scoredCount,
  tier1Tex,
  tier2Tex,
}: {
  el: FieldElement;
  position: [number, number, number];
  scoredCount: number;
  tier1Tex: THREE.CanvasTexture | null;
  tier2Tex: THREE.CanvasTexture | null;
}) {
  const h = ELEVATED_GOAL_HEIGHTS[el.tier];
  const w = el.widthM;
  const d = el.heightM;
  const palette = PIECE_HEX[el.color];
  const legOffset = w * 0.38;
  const badgeTex = el.tier === 2 ? tier2Tex : tier1Tex;

  return (
    <group position={position}>
      {/* 4 Brushed Aluminum Corner Legs */}
      {(
        [
          [-legOffset, -legOffset],
          [legOffset, -legOffset],
          [-legOffset, legOffset],
          [legOffset, legOffset],
        ] as const
      ).map(([lx, lz], i) => (
        <mesh key={i} position={[lx, h / 2, lz]} castShadow receiveShadow>
          <boxGeometry args={[0.036, h, 0.036]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.78} />
        </mesh>
      ))}

      {/* Lower Structural Collar */}
      <RoundedBox
        args={[w * 0.92, 0.028, d * 0.92]}
        radius={0.006}
        smoothness={2}
        position={[0, 0.025, 0]}
        castShadow
      >
        <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.45} />
      </RoundedBox>

      {/* Colored Goal Tray Frame */}
      <RoundedBox
        args={[w, 0.044, d]}
        radius={0.012}
        smoothness={3}
        position={[0, h - 0.022, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={palette.main}
          emissive={palette.main}
          emissiveIntensity={scoredCount > 0 ? 0.26 : 0}
          roughness={0.3}
          clearcoat={0.35}
        />
      </RoundedBox>

      {/* Scored Status Halo Trim */}
      {scoredCount > 0 && (
        <mesh position={[0, h + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[w * 0.42, w * 0.46, 4]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Top Scoring Deck with L1/L2 Badge */}
      <mesh position={[0, h + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w * 0.78, d * 0.78]} />
        {badgeTex ? (
          <meshStandardMaterial map={badgeTex} roughness={0.5} />
        ) : (
          <meshStandardMaterial color="#F6FAF8" roughness={0.5} />
        )}
      </mesh>
    </group>
  );
}

function CatapultBasketMesh({
  el,
  position,
  scoredCount,
}: {
  el: FieldElement;
  position: [number, number, number];
  scoredCount: number;
}) {
  const r = el.radiusM;
  const h = CATAPULT_BASKET_HEIGHT;
  const palette = PIECE_HEX[el.color];

  return (
    <group position={position}>
      {/* Weighted Dark Base Disc */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.88, r * 0.94, 0.024, 28]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.35} />
      </mesh>

      {/* 4 Vertical Support Struts */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * (r * 0.9), h / 2, Math.sin(a) * (r * 0.9)]}
            castShadow
          >
            <cylinderGeometry args={[0.012, 0.014, h, 10]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.78} />
          </mesh>
        );
      })}

      {/* Translucent Mesh Hopper Cylinder */}
      <mesh position={[0, h / 2 + 0.01, 0]}>
        <cylinderGeometry args={[r * 0.92, r * 0.84, h - 0.02, 28, 1, true]} />
        <meshStandardMaterial
          color="#334155"
          transparent
          opacity={0.42}
          roughness={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Vivid Top Target Hoop */}
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[r * 0.92, 0.022, 12, 32]} />
        <meshPhysicalMaterial
          color={palette.main}
          emissive={palette.main}
          emissiveIntensity={scoredCount > 0 ? 0.26 : 0}
          roughness={0.25}
          clearcoat={0.4}
        />
      </mesh>
    </group>
  );
}

function DynamicPieceMesh({
  obj,
  position,
}: {
  obj: ArenaObject;
  position: [number, number, number];
}) {
  const palette = PIECE_HEX[obj.color];

  if (obj.kind === 'heavy_crate') {
    const s = obj.radiusM * 1.85;
    const h = 0.19;
    return (
      <group position={[position[0], position[1] + h / 2, position[2]]}>
        <RoundedBox args={[s, h, s]} radius={0.016} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial color="#D97706" roughness={0.62} />
        </RoundedBox>
        {/* Dark Iron Corner Trim */}
        <RoundedBox args={[s + 0.008, h * 0.2, s + 0.008]} radius={0.008} smoothness={2} position={[0, h * 0.36, 0]}>
          <meshStandardMaterial color="#451A03" roughness={0.5} metalness={0.45} />
        </RoundedBox>
        <RoundedBox args={[s + 0.008, h * 0.2, s + 0.008]} radius={0.008} smoothness={2} position={[0, -h * 0.36, 0]}>
          <meshStandardMaterial color="#451A03" roughness={0.5} metalness={0.45} />
        </RoundedBox>
      </group>
    );
  }

  if (obj.kind === 'game_cube') {
    const s = obj.radiusM * 1.85;
    return (
      <group position={[position[0], position[1] + s / 2, position[2]]}>
        <RoundedBox args={[s, s, s]} radius={0.014} smoothness={3} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={palette.main}
            roughness={0.26}
            clearcoat={0.5}
            clearcoatRoughness={0.2}
          />
        </RoundedBox>
        <RoundedBox args={[s + 0.004, s * 0.22, s + 0.004]} radius={0.006} smoothness={2}>
          <meshStandardMaterial color={palette.rim} roughness={0.45} />
        </RoundedBox>
      </group>
    );
  }

  if (obj.kind === 'metal_cube') {
    const s = obj.radiusM * 1.85;
    return (
      <group position={[position[0], position[1] + s / 2, position[2]]}>
        <RoundedBox args={[s, s, s]} radius={0.016} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color="#CBD5E1" roughness={0.25} metalness={0.82} />
        </RoundedBox>
        {/* Colored Identification Core */}
        <mesh position={[0, s * 0.32, 0]} castShadow>
          <cylinderGeometry args={[s * 0.28, s * 0.28, s * 0.42, 18]} />
          <meshStandardMaterial color={palette.main} roughness={0.35} />
        </mesh>
        {/* Top Steel Magnetic Target Cap */}
        <mesh position={[0, s * 0.51, 0]}>
          <cylinderGeometry args={[s * 0.2, s * 0.2, 0.01, 16]} />
          <meshStandardMaterial color="#334155" roughness={0.25} metalness={0.88} />
        </mesh>
      </group>
    );
  }

  // Game Ball / Cube / Energy Core
  return (
    <group position={[position[0], position[1] + obj.radiusM, position[2]]}>
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[obj.radiusM, 24, 18]} />
        <meshPhysicalMaterial
          color={palette.main}
          roughness={0.24}
          clearcoat={0.55}
          clearcoatRoughness={0.18}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[obj.radiusM * 0.98, 0.004, 8, 24]} />
        <meshStandardMaterial color={palette.rim} roughness={0.5} />
      </mesh>
    </group>
  );
}

function RobotCargoBalls3D({
  robotConfig,
  robotSnapshot,
  robot3D,
}: {
  robotConfig: RobotConfig;
  robotSnapshot: RobotSnapshot;
  robot3D: readonly [number, number, number];
}) {
  if (robotSnapshot.cargoItems.length === 0) return null;

  const anchors = CHASSIS_ANCHORS[robotConfig.chassis];
  const catapultProfile = getCatapultProfile(anchors);
  const rotY = headingRadToThreeRotY(robotSnapshot.headingRad);

  const lerp3 = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    t: number
  ): [number, number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  const computeCargoLocalCad = (item: CargoBallSnapshot): { pos: [number, number, number]; rCad: number } => {
    const rCad = item.radiusM / ROBOT_CAD_SCALE;
    const p = Math.max(0, Math.min(1, item.progress));

    if (item.mode === 'catapult') {
      const slotSpreadX = item.slotIndex === 0 ? -0.22 : 0.22;
      const laneOffset = rCad * 0.85;
      const wStart: [number, number, number] = [
        0,
        catapultProfile.rampStartY + laneOffset,
        catapultProfile.rampStartZ + 0.12,
      ];
      const wRampLow: [number, number, number] = [
        0,
        catapultProfile.rampStartY + catapultProfile.normalY * (rCad + 0.015),
        catapultProfile.rampStartZ + catapultProfile.normalZ * (rCad + 0.015),
      ];
      const wCrestFront: [number, number, number] = [
        0,
        catapultProfile.crestFrontY + catapultProfile.normalY * (rCad + 0.015),
        catapultProfile.crestFrontZ + catapultProfile.normalZ * (rCad + 0.015),
      ];
      const wCrestRear: [number, number, number] = [
        slotSpreadX * 0.25,
        catapultProfile.crestRearY + rCad + 0.014,
        catapultProfile.crestRearZ,
      ];
      const wRearExit: [number, number, number] = [
        slotSpreadX * 0.72,
        catapultProfile.rearExitY + rCad + 0.01,
        catapultProfile.rearExitZ,
      ];
      const wScoop: [number, number, number] = [
        slotSpreadX,
        catapultProfile.scoopY + rCad + 0.015,
        catapultProfile.scoopZ,
      ];

      if (p < 0.14) {
        return { pos: lerp3(wStart, wRampLow, p / 0.14), rCad };
      }
      if (p < 0.58) {
        return { pos: lerp3(wRampLow, wCrestFront, (p - 0.14) / 0.44), rCad };
      }
      if (p < 0.74) {
        return { pos: lerp3(wCrestFront, wCrestRear, (p - 0.58) / 0.16), rCad };
      }
      if (p < 0.9) {
        return { pos: lerp3(wCrestRear, wRearExit, (p - 0.74) / 0.16), rCad };
      }
      return { pos: lerp3(wRearExit, wScoop, (p - 0.9) / 0.1), rCad };
    }

    // Standalone roller intake 2-ball bay behind the extended front drum
    const bayOffsets: readonly [number, number, number][] = [
      [0, 0.3, anchors.frontZ + 0.22],
      [0, 0.2, anchors.frontZ + 0.62],
    ];
    const target = bayOffsets[item.slotIndex % bayOffsets.length];
    const wEntry: [number, number, number] = [0, 0.18, anchors.frontZ + 0.8];
    const wMid: [number, number, number] = [target[0], 0.24, anchors.frontZ + 0.55];
    const pos =
      p < 0.42 ? lerp3(wEntry, wMid, p / 0.42) : lerp3(wMid, target, (p - 0.42) / 0.58);
    return { pos, rCad };
  };

  return (
    <group
      position={[robot3D[0], 0, robot3D[2]]}
      rotation={[0, rotY, 0]}
      scale={[ROBOT_CAD_SCALE, ROBOT_CAD_SCALE, ROBOT_CAD_SCALE]}
    >
      {robotSnapshot.cargoItems.map((item) => {
        const palette = PIECE_HEX[item.color];
        const { pos, rCad } = computeCargoLocalCad(item);
        return (
          <group key={item.objectId} position={pos}>
            <mesh castShadow receiveShadow>
              <sphereGeometry args={[rCad, 20, 16]} />
              <meshPhysicalMaterial
                color={palette.main}
                roughness={0.24}
                clearcoat={0.55}
                clearcoatRoughness={0.18}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[rCad * 0.98, 0.015, 8, 20]} />
              <meshStandardMaterial color={palette.rim} roughness={0.5} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function DistanceLaser3D({
  readings,
  widthM,
  heightM,
}: {
  readings: SensorReadingsSnapshot;
  widthM: number;
  heightM: number;
}) {
  const o = worldTo3D(readings.distanceRay.originX, readings.distanceRay.originY, widthM, heightM);
  const h = worldTo3D(readings.distanceRay.hitX, readings.distanceRay.hitY, widthM, heightM);
  const y0 = readings.distanceRay.originHeightM;
  const y1 = readings.distanceRay.hitHeightM;

  const beam = useMemo(() => {
    const a = new THREE.Vector3(o[0], y0, o[2]);
    const b = new THREE.Vector3(h[0], y1, h[2]);
    const dir = b.clone().sub(a);
    const len = Math.max(0.01, dir.length());
    const mid: [number, number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2];
    const quat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir.normalize());
    return { mid, len, quat };
  }, [o, h, y0, y1]);

  return (
    <group>
      <mesh position={beam.mid} quaternion={beam.quat}>
        <cylinderGeometry args={[0.006, 0.006, beam.len, 8]} />
        <meshBasicMaterial color="#7C3AED" transparent opacity={0.72} />
      </mesh>
      <mesh position={[h[0], y1, h[2]]}>
        <sphereGeometry args={[0.024, 12, 10]} />
        <meshBasicMaterial color="#A78BFA" />
      </mesh>
    </group>
  );
}

export interface ArenaGhostPreview {
  readonly type: FieldElementType;
  readonly x: number;
  readonly y: number;
  readonly baseY: number;
  readonly rotationRad: number;
  readonly color: ElementColor;
  readonly tier: 1 | 2;
  readonly valid: boolean;
  readonly reason: PlacementReason;
}

function GhostPreviewMesh({
  ghost,
  layout,
}: {
  ghost: ArenaGhostPreview;
  layout: FieldLayout;
}) {
  const meta = FIELD_ELEMENT_CATALOG[ghost.type];
  const gp = worldTo3D(ghost.x, ghost.y, layout.widthM, layout.heightM);
  const ghostColor = !ghost.valid
    ? '#EF4444'
    : ghost.reason === 'stacked'
      ? '#10B981'
      : '#0F766E';
  const height = getElementPhysicalHeightM({
    type: ghost.type,
    radiusM: meta.defaultRadiusM,
    tier: ghost.tier,
  });

  if (ghost.type === 'line_curve') {
    return (
      <CurveLineMesh
        position={gp}
        rotationY={ghost.rotationRad}
        radiusM={meta.defaultRadiusM}
        opacity={0.5}
      />
    );
  }

  const ringR =
    meta.defaultRadiusM > 0
      ? meta.defaultRadiusM + 0.06
      : Math.hypot(meta.defaultWidthM, meta.defaultHeightM) / 2 + 0.04;

  return (
    <group position={[gp[0], ghost.baseY, gp[2]]}>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[ringR - 0.02, ringR, 32]} />
        <meshBasicMaterial color={ghostColor} transparent opacity={0.88} side={THREE.DoubleSide} />
      </mesh>
      {ghost.type === 'game_ball' ? (
        <mesh position={[0, meta.defaultRadiusM, 0]}>
          <sphereGeometry args={[meta.defaultRadiusM, 18, 14]} />
          <meshBasicMaterial color={ghostColor} transparent opacity={0.55} />
        </mesh>
      ) : ghost.type === 'catapult_basket' ? (
        <mesh position={[0, height / 2, 0]}>
          <cylinderGeometry args={[meta.defaultRadiusM, meta.defaultRadiusM, height, 24]} />
          <meshBasicMaterial color={ghostColor} transparent opacity={0.42} />
        </mesh>
      ) : ghost.type === 'metal_cube' || ghost.type === 'game_cube' || ghost.type === 'heavy_crate' ? (
        <mesh position={[0, height / 2, 0]}>
          <boxGeometry args={[meta.defaultRadiusM * 1.85, height, meta.defaultRadiusM * 1.85]} />
          <meshBasicMaterial color={ghostColor} transparent opacity={0.52} />
        </mesh>
      ) : (
        <mesh
          position={[0, height / 2, 0]}
          rotation={[0, meta.supportsRotation ? ghost.rotationRad : 0, 0]}
        >
          <boxGeometry args={[meta.defaultWidthM, height, meta.defaultHeightM]} />
          <meshBasicMaterial color={ghostColor} transparent opacity={0.48} />
        </mesh>
      )}
    </group>
  );
}

export interface ArenaElements3DProps {
  readonly layout: FieldLayout;
  readonly robotConfig: RobotConfig;
  readonly robotSnapshot: RobotSnapshot;
  readonly sensorReadings: SensorReadingsSnapshot;
  readonly objects: readonly ArenaObject[];
  readonly projectiles: readonly ProjectileSnapshot[];
  readonly ghostTrail: readonly GhostWaypoint[];
  readonly goalScores: Readonly<Record<string, number>>;
  readonly showTrail: boolean;
  readonly isEditable: boolean;
  readonly selectedElementId: string | null;
  readonly robotSelected: boolean;
  readonly hoverGhost: ArenaGhostPreview | null;
  readonly dragBlockedPos?: {
    readonly x: number;
    readonly y: number;
    readonly radiusM: number;
  } | null;
}

export function ArenaElements3D({
  layout,
  robotConfig,
  robotSnapshot,
  sensorReadings,
  objects,
  projectiles,
  ghostTrail,
  goalScores,
  showTrail,
  isEditable,
  selectedElementId,
  robotSelected,
  hoverGhost,
  dragBlockedPos,
}: ArenaElements3DProps) {
  const hazardTex = useHazardStripeTexture();
  const tier1Tex = useGoalBadgeTexture(1);
  const tier2Tex = useGoalBadgeTexture(2);

  const trailPoints = useMemo(() => {
    if (!showTrail || ghostTrail.length < 2) return null;
    return ghostTrail.map((pt) => {
      const p = worldTo3D(pt.x, pt.y, layout.widthM, layout.heightM);
      return [p[0], 0.007, p[2]] as [number, number, number];
    });
  }, [showTrail, ghostTrail, layout.widthM, layout.heightM]);

  const robot3D = worldTo3D(robotSnapshot.x, robotSnapshot.y, layout.widthM, layout.heightM);
  const robotHitbox = PART_CATALOG[robotConfig.chassis].hitbox;
  const robotRingRadius = Math.max(robotHitbox.widthM, robotHitbox.lengthM) / 2 + 0.08;
  const colorSampleLocal = useMemo(() => getColorSensorSampleLocalM(robotConfig), [robotConfig]);
  const lineFollowerLocal = useMemo(() => getLineFollowerLocalM(robotConfig), [robotConfig]);
  const rotateHandleWorld = getRobotRotateHandleWorld(
    robotSnapshot.x,
    robotSnapshot.y,
    robotSnapshot.headingRad,
    robotConfig
  );
  const rotateHandle3D = worldTo3D(
    rotateHandleWorld.x,
    rotateHandleWorld.y,
    layout.widthM,
    layout.heightM
  );

  // Map goalId -> elevation height for objects resting on elevated goals
  const goalHeightById = useMemo(() => {
    const map = new Map<string, number>();
    for (const el of layout.elements) {
      if (el.type === 'elevated_goal') {
        map.set(el.id, (el.baseY ?? 0) + ELEVATED_GOAL_HEIGHTS[el.tier]);
      }
    }
    return map;
  }, [layout.elements]);

  return (
    <group>
      {/* 1. Static & Floor Field Elements */}
      {layout.elements.map((el) => {
        const p = worldTo3D(el.x, el.y, layout.widthM, layout.heightM);

        if (el.type === 'slip_zone') {
          return (
            <group key={el.id} position={p}>
              <RoundedBox args={[el.widthM, 0.008, el.heightM]} radius={0.015} smoothness={2} position={[0, 0.004, 0]} receiveShadow>
                <meshPhysicalMaterial
                  color="#7DD3FC"
                  transparent
                  opacity={0.62}
                  roughness={0.08}
                  clearcoat={0.95}
                  clearcoatRoughness={0.08}
                />
              </RoundedBox>
            </group>
          );
        }

        if (el.type === 'color_pad') {
          const palette = PIECE_HEX[el.color];
          return (
            <group key={el.id} position={p}>
              <mesh position={[0, 0.0015, 0]} receiveShadow>
                <boxGeometry args={[el.widthM, 0.003, el.heightM]} />
                <meshStandardMaterial color={palette.main} roughness={0.68} />
              </mesh>
              <mesh position={[0, 0.0035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[el.widthM * 0.34, el.widthM * 0.37, 4]} />
                <meshBasicMaterial color="#FFFFFF" transparent opacity={0.35} />
              </mesh>
            </group>
          );
        }

        if (el.type === 'line_straight') {
          return (
            <mesh
              key={el.id}
              position={[p[0], 0.0095, p[2]]}
              rotation={[0, el.rotationRad, 0]}
              receiveShadow
            >
              <boxGeometry args={[el.widthM, 0.004, el.heightM]} />
              <meshStandardMaterial color="#18181B" roughness={0.85} />
            </mesh>
          );
        }

        if (el.type === 'line_curve') {
          return (
            <CurveLineMesh
              key={el.id}
              position={p}
              rotationY={el.rotationRad}
              radiusM={el.radiusM}
            />
          );
        }

        if (el.type === 'wall') {
          return (
            <group key={el.id} position={[p[0], el.baseY ?? 0, p[2]]} rotation={[0, el.rotationRad, 0]}>
              <RoundedBox
                args={[el.widthM, WALL_HEIGHT, el.heightM]}
                radius={0.012}
                smoothness={2}
                position={[0, WALL_HEIGHT / 2, 0]}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.38} />
              </RoundedBox>
              {/* Aluminum Top Cap */}
              <mesh position={[0, WALL_HEIGHT + 0.006, 0]} castShadow>
                <boxGeometry args={[el.widthM + 0.01, 0.016, el.heightM + 0.01]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.78} />
              </mesh>
              {/* Teal Center Accent Stripe */}
              <mesh position={[0, WALL_HEIGHT * 0.5, 0]}>
                <boxGeometry args={[el.widthM + 0.004, 0.036, el.heightM + 0.004]} />
                <meshStandardMaterial color="#0F766E" roughness={0.4} />
              </mesh>
            </group>
          );
        }

        if (el.type === 'low_barrier') {
          return (
            <group key={el.id} position={[p[0], el.baseY ?? 0, p[2]]} rotation={[0, el.rotationRad, 0]}>
              <RoundedBox
                args={[el.widthM, LOW_BARRIER_HEIGHT, el.heightM]}
                radius={0.014}
                smoothness={2}
                position={[0, LOW_BARRIER_HEIGHT / 2, 0]}
                castShadow
                receiveShadow
              >
                {hazardTex ? (
                  <meshStandardMaterial map={hazardTex} roughness={0.48} />
                ) : (
                  <meshStandardMaterial color="#F59E0B" roughness={0.48} />
                )}
              </RoundedBox>
            </group>
          );
        }

        if (el.type === 'elevated_goal') {
          return (
            <ElevatedGoalMesh
              key={el.id}
              el={el}
              position={[p[0], el.baseY ?? 0, p[2]]}
              scoredCount={goalScores[el.id] ?? 0}
              tier1Tex={tier1Tex}
              tier2Tex={tier2Tex}
            />
          );
        }

        if (el.type === 'catapult_basket') {
          return (
            <CatapultBasketMesh
              key={el.id}
              el={el}
              position={[p[0], el.baseY ?? 0, p[2]]}
              scoredCount={goalScores[el.id] ?? 0}
            />
          );
        }

        return null;
      })}

      {/* 2. Ghost Trail */}
      {trailPoints && (
        <Line points={trailPoints} color="#0F766E" lineWidth={2.5} dashed dashSize={0.08} gapSize={0.05} />
      )}

      {/* 3. Dynamic Field Pieces (Balls, Metal Cubes, Heavy Crates) */}
      {objects.map((obj) => {
        if (obj.collected || obj.inFlight) return null;
        const p = worldTo3D(obj.x, obj.y, layout.widthM, layout.heightM);
        let yOffset = obj.baseY ?? 0;
        if (obj.held) {
          const anchors = CHASSIS_ANCHORS[robotConfig.chassis];
          const isLiftCoupled =
            robotConfig.topTool === 'linear_slide_lift' &&
            (robotConfig.frontTool === 'servo_claw' || robotConfig.frontTool === 'magnetic_picker');
          const liftOffsetCad = isLiftCoupled
            ? getLiftOffsetCad(anchors, robotSnapshot.liftVisualCm)
            : 0;

          if (robotConfig.frontTool === 'magnetic_picker') {
            const discBottomCadY = isLiftCoupled
              ? 0.23 + liftOffsetCad + (robotSnapshot.magnetLowered ? 0.262 : 0.42) - 0.053
              : (robotSnapshot.magnetLowered ? 0.492 : 0.69) - 0.053;
            const objFullH =
              obj.kind === 'heavy_crate'
                ? 0.19
                : obj.kind === 'metal_cube' || obj.kind === 'game_cube'
                  ? obj.radiusM * 1.85
                  : obj.radiusM * 2;
            yOffset = Math.max(0, discBottomCadY * ROBOT_CAD_SCALE - objFullH);
          } else {
            const jawCenterCadY = isLiftCoupled ? 0.23 + liftOffsetCad : anchors.frontY - 0.02;
            const objHalfH =
              obj.kind === 'heavy_crate'
                ? 0.095
                : obj.kind === 'metal_cube' || obj.kind === 'game_cube'
                  ? (obj.radiusM * 1.85) / 2
                  : obj.radiusM;
            yOffset = Math.max(0.012, jawCenterCadY * ROBOT_CAD_SCALE - objHalfH);
          }
        } else if ((obj.elevationLevel ?? 0) > 0 && obj.scoredGoalId && yOffset <= 0.01) {
          yOffset = goalHeightById.get(obj.scoredGoalId) ?? 0.18;
        }
        return <DynamicPieceMesh key={obj.id} obj={obj} position={[p[0], yOffset, p[2]]} />;
      })}

      {/* 3b. Animated In-Bay & Catapult-Ramp Cargo Balls */}
      <RobotCargoBalls3D
        robotConfig={robotConfig}
        robotSnapshot={robotSnapshot}
        robot3D={robot3D}
      />

      {/* 4. Airborne 3D Catapult Projectiles */}
      {projectiles.map((proj) => {
        const p = worldTo3D(proj.x, proj.y, layout.widthM, layout.heightM);
        const start = worldTo3D(proj.startX, proj.startY, layout.widthM, layout.heightM);
        const target = worldTo3D(proj.targetX, proj.targetY, layout.widthM, layout.heightM);
        const palette = PIECE_HEX[proj.color];
        const baseY = proj.startHeightM * (1 - proj.progress) + proj.targetHeightM * proj.progress;
        return (
          <group key={proj.objectId}>
            <Line
              points={[
                [start[0], proj.startHeightM, start[2]],
                [(start[0] + target[0]) / 2, Math.max(proj.startHeightM, 0.14) + 0.42, (start[2] + target[2]) / 2],
                [target[0], proj.targetHeightM, target[2]],
              ]}
              color="#EA580C"
              lineWidth={2}
              dashed
              dashSize={0.07}
              gapSize={0.05}
            />
            {/* Ground Contact Shadow */}
            <mesh position={[p[0], 0.004, p[2]]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[Math.max(0.03, 0.07 * (1 - proj.arcHeightM)), 16]} />
              <meshBasicMaterial color="#0F172A" transparent opacity={0.28} />
            </mesh>
            {/* Airborne Ball */}
            <mesh position={[p[0], baseY + proj.arcHeightM, p[2]]} castShadow>
              <sphereGeometry args={[0.048, 20, 16]} />
              <meshPhysicalMaterial color={palette.main} roughness={0.22} clearcoat={0.6} />
            </mesh>
          </group>
        );
      })}

      {/* 5. Live 3D Sensor Overlays */}
      {robotConfig.sensors.distance && (
        <DistanceLaser3D readings={sensorReadings} widthM={layout.widthM} heightM={layout.heightM} />
      )}

      {robotConfig.sensors.color && (
        <group
          position={[robot3D[0], 0.008, robot3D[2]]}
          rotation={[0, headingRadToThreeRotY(robotSnapshot.headingRad), 0]}
        >
          <mesh position={[0, 0, colorSampleLocal.fwdM]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.025, 0.055, 20]} />
            <meshBasicMaterial
              color={
                sensorReadings.color !== 'none'
                  ? PIECE_HEX[sensorReadings.color].main
                  : '#C4B5FD'
              }
              transparent
              opacity={0.75}
            />
          </mesh>
        </group>
      )}

      {robotConfig.sensors.lineFollower && (
        <group
          position={[robot3D[0], 0.012, robot3D[2]]}
          rotation={[0, headingRadToThreeRotY(robotSnapshot.headingRad), 0]}
        >
          {(
            [
              { x: -lineFollowerLocal.channelOffsetM, on: sensorReadings.lineChannels.left },
              { x: 0, on: sensorReadings.lineChannels.center },
              { x: lineFollowerLocal.channelOffsetM, on: sensorReadings.lineChannels.right },
            ] as const
          ).map((ch, idx) => (
            <mesh key={idx} position={[ch.x, 0, lineFollowerLocal.fwdM]}>
              <sphereGeometry args={[0.014, 10, 8]} />
              <meshBasicMaterial color={ch.on ? '#10B981' : '#334155'} />
            </mesh>
          ))}
        </group>
      )}

      {robotConfig.sensors.gps && (
        <mesh position={[robot3D[0], 0.26, robot3D[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.165, 24]} />
          <meshBasicMaterial color="#22D3EE" transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* 6. Sandbox Selection Ring & 3D Rotation Handle */}
      {isEditable && selectedElementId && (() => {
        const sel = layout.elements.find((e) => e.id === selectedElementId);
        if (!sel) return null;
        const sp = worldTo3D(sel.x, sel.y, layout.widthM, layout.heightM);
        const r =
          sel.radiusM > 0
            ? sel.radiusM + 0.07
            : Math.hypot(sel.widthM, sel.heightM) / 2 + 0.06;
        return (
          <mesh position={[sp[0], (sel.baseY ?? 0) + 0.009, sp[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[r - 0.02, r, 32]} />
            <meshBasicMaterial color="#0F766E" />
          </mesh>
        );
      })()}

      {isEditable && robotSelected && (
        <group>
          <mesh position={[robot3D[0], 0.01, robot3D[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[robotRingRadius - 0.02, robotRingRadius, 36]} />
            <meshBasicMaterial color="#0F766E" />
          </mesh>
          <Line
            points={[
              [robot3D[0], 0.025, robot3D[2]],
              [rotateHandle3D[0], 0.025, rotateHandle3D[2]],
            ]}
            color="#0F766E"
            lineWidth={2.5}
          />
          <group
            position={[rotateHandle3D[0], 0.024, rotateHandle3D[2]]}
            rotation={[0, headingRadToThreeRotY(robotSnapshot.headingRad), 0]}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.036, 0.072, 3]} />
              <meshBasicMaterial color="#0F766E" />
            </mesh>
          </group>
        </group>
      )}

      {/* 7. Translucent Placement & Blocked Drag Feedback */}
      {isEditable && hoverGhost && <GhostPreviewMesh ghost={hoverGhost} layout={layout} />}

      {isEditable && dragBlockedPos && (() => {
        const bp = worldTo3D(dragBlockedPos.x, dragBlockedPos.y, layout.widthM, layout.heightM);
        const r = Math.max(0.14, dragBlockedPos.radiusM + 0.06);
        return (
          <mesh position={[bp[0], 0.015, bp[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[r - 0.025, r, 32]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
        );
      })()}
    </group>
  );
}
