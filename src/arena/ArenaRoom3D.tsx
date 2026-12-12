import { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const ROOM_HALF_W = 3.35;
const ROOM_Z_MIN = -2.85;
const ROOM_Z_MAX = 5.45;
const ROOM_DEPTH = ROOM_Z_MAX - ROOM_Z_MIN;
const ROOM_CENTER_Z = (ROOM_Z_MIN + ROOM_Z_MAX) / 2;
const ROOM_WIDTH = ROOM_HALF_W * 2;
const ROOM_WALL_H = 4.65;
const FLOOR_Y = -0.09;

/**
 * Procedural 512x512 floor tile texture matching `src/cad/LabEnvironment.tsx`
 * (`#5B7579` / `#556E72` tiles over `#4D6569` grout).
 */
function useLabTileFloorTexture() {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#35474B';
    ctx.fillRect(0, 0, 512, 512);

    const tiles: readonly { x: number; y: number; color: string }[] = [
      { x: 3, y: 3, color: '#465C61' },
      { x: 259, y: 3, color: '#40555A' },
      { x: 3, y: 259, color: '#40555A' },
      { x: 259, y: 259, color: '#465C61' },
    ];
    for (const tile of tiles) {
      ctx.fillStyle = tile.color;
      ctx.fillRect(tile.x, tile.y, 250, 250);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 3);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function useFloorShadowTexture() {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 86, 128, 128, 127);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.16)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function usePegboardTexture() {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 128);

    for (let y = 12; y <= 116; y += 16) {
      for (let x = 12; x <= 244; x += 16) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function useLabPlaqueTexture() {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#2D3A46';
    ctx.fillRect(0, 0, 128, 48);

    ctx.fillStyle = '#0F766E';
    ctx.fillRect(10, 6, 108, 2);
    ctx.fillRect(10, 40, 108, 2);

    ctx.fillStyle = '#E2ECE9';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LAB', 64, 25);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function LabTwoToneWall({
  width,
  position,
  rotationY,
}: {
  width: number;
  position: readonly [number, number, number];
  rotationY: number;
}) {
  const dadoH = 1.18;
  const upperH = ROOM_WALL_H - dadoH;
  return (
    <group position={[position[0], position[1], position[2]]} rotation={[0, rotationY, 0]}>
      {/* Matte Slate Baseboard (matches LabEnvironment) */}
      <mesh position={[0, FLOOR_Y + 0.08, 0.004]}>
        <planeGeometry args={[width, 0.16]} />
        <meshStandardMaterial color="#64748B" roughness={0.65} side={THREE.FrontSide} />
      </mesh>
      {/* Lower Soft Sage-Mist Dado Wall */}
      <mesh position={[0, FLOOR_Y + dadoH / 2, 0]} receiveShadow>
        <planeGeometry args={[width, dadoH]} />
        <meshStandardMaterial color="#DFE5E3" roughness={0.9} side={THREE.FrontSide} />
      </mesh>
      {/* Soft Chair Rail */}
      <mesh position={[0, FLOOR_Y + dadoH, 0.012]}>
        <boxGeometry args={[width, 0.048, 0.024]} />
        <meshStandardMaterial color="#C5CFD2" roughness={0.6} />
      </mesh>
      {/* Upper Calm Off-White Studio Plaster */}
      <mesh position={[0, FLOOR_Y + dadoH + upperH / 2, 0]} receiveShadow>
        <planeGeometry args={[width, upperH]} />
        <meshStandardMaterial color="#ECEEEB" roughness={0.92} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}

function PottedStudioPlant({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, FLOOR_Y, z]}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.15, 0.115, 0.28, 18]} />
        <meshStandardMaterial color="#B96E4B" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.27, 0]} castShadow>
        <cylinderGeometry args={[0.165, 0.155, 0.036, 18]} />
        <meshStandardMaterial color="#A86140" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.026, 0.34, 8]} />
        <meshStandardMaterial color="#6D523D" roughness={0.85} />
      </mesh>
      {[
        { fx: 0, fy: 0.61, fz: 0, r: 0.16, col: '#5E8465' },
        { fx: -0.095, fy: 0.53, fz: 0.06, r: 0.115, col: '#6B9170' },
        { fx: 0.1, fy: 0.55, fz: -0.05, r: 0.12, col: '#537759' },
        { fx: 0.02, fy: 0.7, fz: 0.04, r: 0.11, col: '#6E9573' },
      ].map((leaf, i) => (
        <mesh key={i} position={[leaf.fx, leaf.fy, leaf.fz]} castShadow>
          <sphereGeometry args={[leaf.r, 12, 10]} />
          <meshStandardMaterial color={leaf.col} roughness={0.82} />
        </mesh>
      ))}
    </group>
  );
}

function StudioDraftingStool({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, FLOOR_Y, z]}>
      <mesh position={[0, 0.56, 0]} castShadow>
        <cylinderGeometry args={[0.185, 0.195, 0.062, 24]} />
        <meshStandardMaterial color="#157A72" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.522, 0]}>
        <cylinderGeometry args={[0.175, 0.175, 0.016, 24]} />
        <meshStandardMaterial color="#1E293B" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.3, 12]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.25} metalness={0.82} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.036, 0.22, 12]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.135, 0.01, 8, 24]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.24} metalness={0.84} />
      </mesh>
      {[0, 1, 2, 3, 4].map((idx) => {
        const ang = (idx * Math.PI * 2) / 5;
        return (
          <group key={idx} rotation={[0, ang, 0]}>
            <mesh position={[0.105, 0.07, 0]} rotation={[0, 0, -0.18]} castShadow>
              <boxGeometry args={[0.21, 0.025, 0.028]} />
              <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.45} />
            </mesh>
            <mesh position={[0.2, 0.024, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.02, 10]} />
              <meshStandardMaterial color="#1E293B" roughness={0.85} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function DeskGamepadProp({ x, y, z, rotationY }: { x: number; y: number; z: number; rotationY: number }) {
  return (
    <group position={[x, y, z]} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.002, 0]} receiveShadow>
        <boxGeometry args={[0.36, 0.004, 0.22]} />
        <meshStandardMaterial color="#334155" roughness={0.9} />
      </mesh>
      <RoundedBox args={[0.18, 0.03, 0.095]} radius={0.012} smoothness={2} position={[0, 0.018, 0]} castShadow>
        <meshStandardMaterial color="#25313E" roughness={0.45} metalness={0.2} />
      </RoundedBox>
      {([-0.074, 0.074] as const).map((gx) => (
        <RoundedBox
          key={gx}
          args={[0.042, 0.028, 0.084]}
          radius={0.012}
          smoothness={2}
          position={[gx, 0.015, 0.034]}
          rotation={[0, gx < 0 ? 0.22 : -0.22, 0]}
          castShadow
        >
          <meshStandardMaterial color="#1E293B" roughness={0.52} />
        </RoundedBox>
      ))}
      {([-0.034, 0.03] as const).map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.037, idx === 0 ? -0.012 : 0.012]}>
          <cylinderGeometry args={[0.012, 0.014, 0.011, 12]} />
          <meshStandardMaterial color="#0F172A" roughness={0.7} />
        </mesh>
      ))}
      {[
        { bx: 0.06, bz: -0.004, col: '#D9A043' },
        { bx: 0.072, bz: -0.014, col: '#D45750' },
        { bx: 0.048, bz: -0.014, col: '#4776B8' },
      ].map((btn, i) => (
        <mesh key={i} position={[btn.bx, 0.035, btn.bz]}>
          <cylinderGeometry args={[0.0052, 0.0052, 0.006, 10]} />
          <meshStandardMaterial color={btn.col} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export interface ArenaRoom3DProps {
  readonly fieldWidthM: number;
  readonly fieldHeightM: number;
  readonly roomTitle?: string;
}

export function ArenaRoom3D(_props: ArenaRoom3DProps) {
  const floorTex = useLabTileFloorTexture();
  const shadowTex = useFloorShadowTexture();
  const pegboardTex = usePegboardTexture();
  const labPlaqueTex = useLabPlaqueTexture();

  return (
    <group>
      {/* Calmer Deep Teal-Slate Lab Floor Tiles (Reduces Outer Glare While Preserving EVA Contrast) */}
      <mesh position={[0, FLOOR_Y, ROOM_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM_WIDTH + 0.2, ROOM_DEPTH + 0.2]} />
        {floorTex ? (
          <meshStandardMaterial color="#FFFFFF" map={floorTex} roughness={0.9} metalness={0.01} />
        ) : (
          <meshStandardMaterial color="#40555A" roughness={0.9} metalness={0.01} />
        )}
      </mesh>

      {/* Soft Contact Drop Shadow under Field Table + Subtle Perimeter Tape */}
      {shadowTex && (
        <mesh position={[0, FLOOR_Y + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.95, 4.95]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
        </mesh>
      )}
      {([-2.32, 2.32] as const).map((zLine) => (
        <mesh key={`tz-${zLine}`} position={[0, FLOOR_Y + 0.003, zLine]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.68, 0.025]} />
          <meshBasicMaterial color="#7CA2A4" transparent opacity={0.16} />
        </mesh>
      ))}
      {([-2.32, 2.32] as const).map((xLine) => (
        <mesh key={`tx-${xLine}`} position={[xLine, FLOOR_Y + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.025, 4.64]} />
          <meshBasicMaterial color="#7CA2A4" transparent opacity={0.16} />
        </mesh>
      ))}

      {/* 4 Compact Enclosed Two-Tone Studio Walls */}
      <LabTwoToneWall width={ROOM_WIDTH + 0.1} position={[0, 0, ROOM_Z_MIN]} rotationY={0} />
      <LabTwoToneWall width={ROOM_WIDTH + 0.1} position={[0, 0, ROOM_Z_MAX]} rotationY={Math.PI} />
      <LabTwoToneWall
        width={ROOM_DEPTH + 0.1}
        position={[-ROOM_HALF_W, 0, ROOM_CENTER_Z]}
        rotationY={Math.PI / 2}
      />
      <LabTwoToneWall
        width={ROOM_DEPTH + 0.1}
        position={[ROOM_HALF_W, 0, ROOM_CENTER_Z]}
        rotationY={-Math.PI / 2}
      />

      {/* Soft Architectural Corner Pilasters */}
      {(
        [
          [-ROOM_HALF_W + 0.055, ROOM_Z_MIN + 0.055],
          [ROOM_HALF_W - 0.055, ROOM_Z_MIN + 0.055],
          [-ROOM_HALF_W + 0.055, ROOM_Z_MAX - 0.055],
          [ROOM_HALF_W - 0.055, ROOM_Z_MAX - 0.055],
        ] as const
      ).map(([px, pz], idx) => (
        <mesh key={idx} position={[px, FLOOR_Y + ROOM_WALL_H / 2, pz]} receiveShadow>
          <boxGeometry args={[0.12, ROOM_WALL_H, 0.12]} />
          <meshStandardMaterial color="#C5CFD2" roughness={0.78} />
        </mesh>
      ))}

      {/* ================= WEST WALL (-X): CLEAN WORKBENCH ANCHOR ================= */}
      {/* 1. Compact Rolling 4-Drawer Tool Chest + Mounted Wall Pegboard Above */}
      <group position={[-3.04, FLOOR_Y, -0.35]} rotation={[0, Math.PI / 2, 0]}>
        {([-0.36, 0.36] as const).map((cx) =>
          ([-0.18, 0.18] as const).map((cz) => (
            <mesh key={`rc-${cx}-${cz}`} position={[cx, 0.04, cz]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.032, 10]} />
              <meshStandardMaterial color="#1E293B" roughness={0.86} />
            </mesh>
          ))
        )}
        <RoundedBox args={[0.9, 0.66, 0.46]} radius={0.018} smoothness={2} position={[0, 0.41, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.32} />
        </RoundedBox>
        <mesh position={[0, 0.75, 0]}>
          <boxGeometry args={[0.84, 0.02, 0.4]} />
          <meshStandardMaterial color="#0F766E" roughness={0.78} />
        </mesh>
        {[0.19, 0.34, 0.49, 0.64].map((dy) => (
          <group key={dy} position={[0, dy, 0.235]}>
            <mesh>
              <boxGeometry args={[0.8, 0.115, 0.014]} />
              <meshStandardMaterial color="#475569" roughness={0.52} />
            </mesh>
            <mesh position={[0, 0.015, 0.012]}>
              <boxGeometry args={[0.46, 0.014, 0.012]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.78} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Wall-Mounted Perforated Tool Pegboard above Rolling Chest */}
      <group position={[-ROOM_HALF_W + 0.03, 1.38, -0.35]} rotation={[0, Math.PI / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.42, 0.78, 0.028]} />
          <meshStandardMaterial color="#0F766E" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0.016]}>
          <boxGeometry args={[1.32, 0.68, 0.014]} />
          <meshStandardMaterial map={pegboardTex ?? undefined} color="#FFFFFF" roughness={0.7} />
        </mesh>
        <mesh position={[-0.42, 0.04, 0.03]}>
          <boxGeometry args={[0.036, 0.26, 0.014]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.82} />
        </mesh>
        {[
          { gx: 0.16, r: 0.105, col: '#E5B95C' },
          { gx: 0.44, r: 0.088, col: '#CBD5E1' },
        ].map((g) => (
          <mesh key={g.gx} position={[g.gx, 0.07, 0.032]}>
            <torusGeometry args={[g.r, 0.02, 8, 18]} />
            <meshStandardMaterial color={g.col} roughness={0.32} metalness={0.68} />
          </mesh>
        ))}
      </group>

      {/* ================= EAST WALL (+X): WINDOW & CODING DESK ================= */}
      {/* 2. Signature Multi-Pane Frosted Daylight Studio Window */}
      <group position={[ROOM_HALF_W - 0.035, 1.65, -0.15]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[2.8, 1.8, 0.05]} />
          <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.018]}>
          <planeGeometry args={[2.64, 1.64]} />
          <meshStandardMaterial
            color="#E2F1F8"
            emissive="#D8ECFA"
            emissiveIntensity={0.58}
            roughness={0.22}
          />
        </mesh>
        {([-0.46, 0.46] as const).map((mx) => (
          <mesh key={mx} position={[mx, 0, 0.025]}>
            <boxGeometry args={[0.042, 1.66, 0.02]} />
            <meshStandardMaterial color="#334155" roughness={0.45} />
          </mesh>
        ))}
        <mesh position={[0, 0.1, 0.025]}>
          <boxGeometry args={[2.66, 0.042, 0.02]} />
          <meshStandardMaterial color="#334155" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.91, 0.06]}>
          <boxGeometry args={[2.9, 0.04, 0.14]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.35} metalness={0.6} />
        </mesh>
      </group>

      {/* 3. ONE Clean Birch Coding Desk + ONE Teal Drafting Stool */}
      <group position={[3.02, FLOOR_Y, -0.15]} rotation={[0, -Math.PI / 2, 0]}>
        <RoundedBox args={[1.65, 0.07, 0.5]} radius={0.016} smoothness={2} position={[0, 0.74, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#DDBB8E" roughness={0.62} />
        </RoundedBox>
        {([-0.71, 0.71] as const).map((lx) =>
          ([-0.18, 0.18] as const).map((lz) => (
            <mesh key={`ed-leg-${lx}-${lz}`} position={[lx, 0.36, lz]} castShadow>
              <boxGeometry args={[0.052, 0.72, 0.052]} />
              <meshStandardMaterial color="#2D3A46" roughness={0.46} metalness={0.42} />
            </mesh>
          ))
        )}
        {/* Open Brushed Aluminum Lab Laptop */}
        <group position={[-0.36, 0.785, 0.02]} rotation={[0, 0.18, 0]}>
          <RoundedBox args={[0.38, 0.016, 0.25]} radius={0.005} smoothness={2} castShadow>
            <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.76} />
          </RoundedBox>
          <group position={[0, 0.12, -0.11]} rotation={[-0.25, 0, 0]}>
            <RoundedBox args={[0.38, 0.23, 0.012]} radius={0.005} smoothness={2} castShadow>
              <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.72} />
            </RoundedBox>
            <mesh position={[0, 0, 0.007]}>
              <planeGeometry args={[0.34, 0.19]} />
              <meshStandardMaterial color="#0B3B3A" emissive="#0F766E" emissiveIntensity={0.42} roughness={0.25} />
            </mesh>
            <mesh position={[-0.06, 0.03, 0.0085]}>
              <planeGeometry args={[0.16, 0.014]} />
              <meshBasicMaterial color="#5EEAD4" />
            </mesh>
            <mesh position={[-0.03, 0, 0.0085]}>
              <planeGeometry args={[0.22, 0.011]} />
              <meshBasicMaterial color="#99F6E4" />
            </mesh>
          </group>
        </group>

        {/* 3D FTC Gamepad Controller on Desk Pad */}
        <DeskGamepadProp x={0.26} y={0.778} z={0.05} rotationY={-0.1} />
      </group>
      <StudioDraftingStool x={2.58} z={0.05} />

      {/* ================= NORTH WALL (-Z): ENTRANCE DOORS & CORNER PLANT ================= */}
      {/* 4. Twin Matte Slate-Teal Lab Entrance Double Doors */}
      <group position={[-1.15, FLOOR_Y, ROOM_Z_MIN + 0.04]}>
        <mesh position={[0, 2.35, 0]} castShadow>
          <boxGeometry args={[2.0, 0.07, 0.08]} />
          <meshStandardMaterial color="#2D3A46" roughness={0.46} metalness={0.42} />
        </mesh>
        {([-0.97, 0.97] as const).map((fx) => (
          <mesh key={`df-${fx}`} position={[fx, 1.18, 0]} castShadow>
            <boxGeometry args={[0.07, 2.38, 0.08]} />
            <meshStandardMaterial color="#2D3A46" roughness={0.46} metalness={0.42} />
          </mesh>
        ))}
        {([-0.46, 0.46] as const).map((dx) => (
          <group key={`dl-${dx}`} position={[dx, 1.16, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.9, 2.32, 0.05]} />
              <meshStandardMaterial color="#4E6A6C" roughness={0.78} metalness={0.05} />
            </mesh>
            <mesh position={[0, 0.2, 0.027]}>
              <boxGeometry args={[0.36, 1.24, 0.01]} />
              <meshStandardMaterial color="#2D3A46" roughness={0.5} metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.2, 0.033]}>
              <boxGeometry args={[0.3, 1.18, 0.008]} />
              <meshStandardMaterial
                color="#DCE9EE"
                emissive="#DCE9EE"
                emissiveIntensity={0.22}
                roughness={0.28}
              />
            </mesh>
            <mesh position={[0, -0.18, 0.046]} castShadow>
              <boxGeometry args={[0.66, 0.04, 0.036]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.78} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.54, 0.01]}>
          <boxGeometry args={[0.48, 0.18, 0.02]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.72} />
        </mesh>
        <mesh position={[0, 2.54, 0.022]}>
          <planeGeometry args={[0.44, 0.15]} />
          <meshStandardMaterial map={labPlaqueTex ?? undefined} color="#FFFFFF" roughness={0.45} />
        </mesh>
      </group>

      {/* 5. NE Corner Potted Indoor Studio Plant */}
      <PottedStudioPlant x={2.65} z={-2.35} />
    </group>
  );
}
