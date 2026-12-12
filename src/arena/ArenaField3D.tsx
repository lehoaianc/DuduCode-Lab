import { useEffect, useMemo } from 'react';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ArenaRoom3D } from './ArenaRoom3D';
import { PERIMETER_WALL_HEIGHT, worldTo3D } from './arena3DMath';
import { FIELD_TILE_M, type FieldLayout } from './fieldTypes';

const MAJOR_CM_TICKS = [0, 60, 120, 180, 240, 300, 360] as const;
const PX_PER_M = 500;

function useSouthXRulerTexture(fieldWidthM: number) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const padLeftM = 0.14;
    const padRightM = 0.2;
    const totalW = fieldWidthM + padLeftM + padRightM;
    const depthM = 0.28;
    const canvasW = Math.round(totalW * PX_PER_M);
    const canvasH = Math.round(depthM * PX_PER_M);

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const padX = padLeftM * PX_PER_M;
    const spanX = fieldWidthM * PX_PER_M;

    ctx.fillStyle = '#2A3540';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Calm muted teal edge line bordering the field
    ctx.fillStyle = '#0F766E';
    ctx.fillRect(0, 0, canvasW, 6);

    // Minor half-tile ticks (every 30 cm)
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 12; i++) {
      if (i % 2 === 0) continue;
      const px = padX + (i / 12) * spanX;
      ctx.beginPath();
      ctx.moveTo(px, 6);
      ctx.lineTo(px, 28);
      ctx.stroke();
    }

    // Major ticks + 1:1 undistorted warm-white numerals
    ctx.font = '800 56px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    MAJOR_CM_TICKS.forEach((cm, idx) => {
      const px = padX + (idx / 6) * spanX;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, 6);
      ctx.lineTo(px, 36);
      ctx.stroke();

      const label = `${cm}`;
      const pillW = Math.max(82, label.length * 38 + 26);
      ctx.fillStyle = '#344352';
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(px - pillW / 2, 44, pillW, 74, 14);
        ctx.fill();
      } else {
        ctx.fillRect(px - pillW / 2, 44, pillW, 74);
      }

      ctx.fillStyle = '#EDEAE4';
      ctx.fillText(label, px, 82);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, [fieldWidthM]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function useWestYRulerTexture(fieldHeightM: number) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const widthM = 0.34;
    const padTopM = 0.2;
    const padBottomM = 0.14;
    const totalH = fieldHeightM + padTopM + padBottomM;
    const canvasW = Math.round(widthM * PX_PER_M);
    const canvasH = Math.round(totalH * PX_PER_M);

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const padTopPx = padTopM * PX_PER_M;
    const spanY = fieldHeightM * PX_PER_M;

    ctx.fillStyle = '#2A3540';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Calm muted teal edge bar bordering the field
    ctx.fillStyle = '#0F766E';
    ctx.fillRect(canvasW - 6, 0, 6, canvasH);

    // Minor half-tile ticks (every 30 cm)
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 12; i++) {
      if (i % 2 === 0) continue;
      const u = i / 12;
      const py = padTopPx + (1 - u) * spanY;
      ctx.beginPath();
      ctx.moveTo(canvasW - 28, py);
      ctx.lineTo(canvasW - 6, py);
      ctx.stroke();
    }

    // Major ticks + upright horizontal warm-white numerals
    ctx.font = '800 48px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    MAJOR_CM_TICKS.forEach((cm, idx) => {
      const u = idx / 6;
      const py = padTopPx + (1 - u) * spanY;

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(canvasW - 34, py);
      ctx.lineTo(canvasW - 6, py);
      ctx.stroke();

      ctx.fillStyle = '#344352';
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(12, py - 32, 114, 64, 14);
        ctx.fill();
      } else {
        ctx.fillRect(12, py - 32, 114, 64);
      }

      ctx.fillStyle = '#EDEAE4';
      ctx.fillText(`${cm}`, 69, py + 2);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, [fieldHeightM]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function useCornerOriginTexture() {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#2A3540';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#0F766E';
    ctx.fillRect(244, 0, 12, 12);

    ctx.fillStyle = '#89CFC7';
    ctx.font = '800 68px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('cm', 124, 132);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export interface ArenaField3DProps {
  readonly layout: FieldLayout;
  readonly isEditable: boolean;
  readonly roomTitle?: string;
}

const TILE_INDICES = [0, 1, 2, 3, 4, 5] as const;

export function ArenaField3D({ layout, isEditable, roomTitle }: ArenaField3DProps) {
  const southXRulerTex = useSouthXRulerTexture(layout.widthM);
  const westYRulerTex = useWestYRulerTexture(layout.heightM);
  const cornerOriginTex = useCornerOriginTexture();

  const halfW = layout.widthM / 2;
  const halfH = layout.heightM / 2;
  const wallH = PERIMETER_WALL_HEIGHT;
  const railThickness = 0.045;

  const start3D = worldTo3D(
    layout.startPose.position.x,
    layout.startPose.position.y,
    layout.widthM,
    layout.heightM
  );

  const snapDots = useMemo(() => {
    if (!isEditable) return [];
    const pts: [number, number][] = [];
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 12; c++) {
        const wx = (c + 0.5) * (FIELD_TILE_M / 2);
        const wy = (r + 0.5) * (FIELD_TILE_M / 2);
        pts.push([wx - halfW, halfH - wy]);
      }
    }
    return pts;
  }, [isEditable, halfW, halfH]);

  return (
    <group>
      {/* 3D CAD Lab Matching Floor Fallback & Exact Studio Lighting Rig */}
      <color attach="background" args={['#40555A']} />
      <fog attach="fog" args={['#ECEEEB', 18, 34]} />

      {/* Photographic studio 3-point + overhead pool lighting rig (Matched to CadViewport) */}
      <hemisphereLight args={['#FAFDFC', '#9FB4B4', 0.78]} />
      <directionalLight
        position={[-3.4, 6.2, 3.8]}
        intensity={1.55}
        color="#FFFDF8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-2.8}
        shadow-camera-right={2.8}
        shadow-camera-top={2.8}
        shadow-camera-bottom={-2.8}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={3}
      />
      <spotLight
        position={[0.4, 6.2, 0.6]}
        angle={0.78}
        penumbra={0.9}
        intensity={18}
        distance={14}
        decay={1.4}
        color="#FFFDF5"
      />
      <directionalLight position={[5.5, 2.5, -0.5]} intensity={0.45} color="#D8ECFA" />
      <directionalLight position={[1.8, 3.6, -4.6]} intensity={0.72} color="#E6F4FE" />

      {/* Zero-network baked procedural IBL reflections (Matched to CadViewport) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFFDF8"
          position={[0, 5.8, 0.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9.0, 5.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.75}
          color="#D8ECFA"
          position={[6.2, 2.2, -0.4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[5.2, 2.8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.15}
          color="#FFF5E6"
          position={[-5.4, 2.0, 2.6]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5.5, 2.4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#F0F9FF"
          position={[0, 3.6, -5.8]}
          rotation={[0.45, 0, 0]}
          scale={[7.5, 0.75, 1]}
        />
      </Environment>

      {/* Compact Enclosed Robotics Competition Room */}
      <ArenaRoom3D
        fieldWidthM={layout.widthM}
        fieldHeightM={layout.heightM}
        roomTitle={roomTitle}
      />

      {/* Calm Anodized Field Table Apron Supporting Wide Rulers */}
      <mesh position={[0, -0.044, 0]} receiveShadow>
        <boxGeometry args={[layout.widthM + 0.82, 0.08, layout.heightM + 0.82]} />
        <meshStandardMaterial color="#25313E" roughness={0.48} metalness={0.38} />
      </mesh>
      <mesh position={[0, -0.022, 0]}>
        <boxGeometry args={[layout.widthM + 0.835, 0.016, layout.heightM + 0.835]} />
        <meshStandardMaterial color="#0F766E" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, -0.009, 0]}>
        <boxGeometry args={[layout.widthM + 0.83, 0.007, layout.heightM + 0.83]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.28} metalness={0.78} />
      </mesh>

      {/* Recessed Dark Seam Bed Underneath Tiles */}
      <mesh position={[0, -0.014, 0]} receiveShadow>
        <boxGeometry args={[layout.widthM, 0.012, layout.heightM]} />
        <meshStandardMaterial color="#333C4A" roughness={0.95} />
      </mesh>

      {/* 6x6 Matte EVA Foam Competition Tiles (Top flush at y = 0.000) */}
      {TILE_INDICES.map((row) =>
        TILE_INDICES.map((col) => {
          const isAlt = (row + col) % 2 === 0;
          const x = -halfW + (col + 0.5) * FIELD_TILE_M;
          const z = -halfH + (row + 0.5) * FIELD_TILE_M;
          return (
            <RoundedBox
              key={`${row}-${col}`}
              args={[FIELD_TILE_M - 0.008, 0.016, FIELD_TILE_M - 0.008]}
              radius={0.003}
              smoothness={2}
              position={[x, -0.008, z]}
              receiveShadow
            >
              <meshStandardMaterial
                color={isAlt ? '#4A5564' : '#525E6E'}
                roughness={0.92}
                metalness={0}
              />
            </RoundedBox>
          );
        })
      )}

      {/* Center Competition Crosshair */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.28, 0.016]} />
        <meshBasicMaterial color="#0F766E" transparent opacity={0.42} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.016, 0.28]} />
        <meshBasicMaterial color="#0F766E" transparent opacity={0.42} />
      </mesh>

      {/* Subtle Start Pose Pad Ring */}
      <mesh position={[start3D[0], 0.0015, start3D[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.17, 0.2, 32]} />
        <meshBasicMaterial color="#0F766E" transparent opacity={0.36} />
      </mesh>

      {/* Sub-tile Snap Dots while Idle */}
      {snapDots.map(([dx, dz], idx) => (
        <mesh key={idx} position={[dx, 0.001, dz]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.009, 8]} />
          <meshBasicMaterial color="#0F766E" transparent opacity={0.22} />
        </mesh>
      ))}

      {/* Translucent Polycarbonate Perimeter Walls + Aluminum Rails + Corner Posts */}
      {(
        [
          {
            key: 'north',
            pos: [0, wallH / 2, -halfH - railThickness / 2] as const,
            size: [layout.widthM, wallH, 0.012] as const,
            railSize: [layout.widthM + 0.04, 0.022, railThickness] as const,
            isZ: false,
          },
          {
            key: 'south',
            pos: [0, wallH / 2, halfH + railThickness / 2] as const,
            size: [layout.widthM, wallH, 0.012] as const,
            railSize: [layout.widthM + 0.04, 0.022, railThickness] as const,
            isZ: false,
          },
          {
            key: 'west',
            pos: [-halfW - railThickness / 2, wallH / 2, 0] as const,
            size: [0.012, wallH, layout.heightM] as const,
            railSize: [railThickness, 0.022, layout.heightM + 0.04] as const,
            isZ: true,
          },
          {
            key: 'east',
            pos: [halfW + railThickness / 2, wallH / 2, 0] as const,
            size: [0.012, wallH, layout.heightM] as const,
            railSize: [railThickness, 0.022, layout.heightM + 0.04] as const,
            isZ: true,
          },
        ] as const
      ).map((w) => (
        <group key={w.key}>
          {/* Clear Polycarbonate Panel */}
          <mesh position={[w.pos[0], w.pos[1], w.pos[2]]}>
            <boxGeometry args={w.size} />
            <meshPhysicalMaterial
              color="#E2F1F8"
              transparent
              opacity={0.18}
              roughness={0.12}
              metalness={0.05}
              depthWrite={false}
            />
          </mesh>
          {/* Brushed Aluminum Top & Bottom Extrusion Rails */}
          <mesh position={[w.pos[0], wallH + 0.011, w.pos[2]]} castShadow>
            <boxGeometry args={w.railSize} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.28} metalness={0.78} />
          </mesh>
          <mesh position={[w.pos[0], 0.011, w.pos[2]]} castShadow>
            <boxGeometry args={w.railSize} />
            <meshStandardMaterial color="#94A3B8" roughness={0.35} metalness={0.65} />
          </mesh>
        </group>
      ))}

      {/* 4 Dark Anodized Corner Gusset Posts */}
      {(
        [
          [-halfW - railThickness / 2, -halfH - railThickness / 2],
          [halfW + railThickness / 2, -halfH - railThickness / 2],
          [-halfW - railThickness / 2, halfH + railThickness / 2],
          [halfW + railThickness / 2, halfH + railThickness / 2],
        ] as const
      ).map(([cx, cz], idx) => (
        <RoundedBox
          key={idx}
          args={[0.075, wallH + 0.036, 0.075]}
          radius={0.01}
          smoothness={2}
          position={[cx, (wallH + 0.02) / 2, cz]}
          castShadow
        >
          <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.5} />
        </RoundedBox>
      ))}

      {/* 1:1 Aspect South (X) & West (Y) Calibration Rulers (cm) — Zero Clipping or Distortion */}
      {southXRulerTex && (
        <mesh position={[0.03, 0.002, halfH + 0.205]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[layout.widthM + 0.34, 0.28]} />
          <meshBasicMaterial map={southXRulerTex} />
        </mesh>
      )}
      {westYRulerTex && (
        <mesh position={[-halfW - 0.23, 0.002, -0.03]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.34, layout.heightM + 0.34]} />
          <meshBasicMaterial map={westYRulerTex} />
        </mesh>
      )}
      {cornerOriginTex && (
        <mesh position={[-halfW - 0.23, 0.003, halfH + 0.205]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.24, 0.24]} />
          <meshBasicMaterial map={cornerOriginTex} />
        </mesh>
      )}
    </group>
  );
}
