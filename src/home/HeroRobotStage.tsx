import { Component, Suspense, useState, type ErrorInfo, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { Box } from 'lucide-react';
import { RobotAssembly } from '../cad/parts/RobotAssembly';
import { isWebGLAvailable } from '../cad/webglSupport';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { HERO_ROBOT_PRESETS, type HeroPresetId } from './homePresets';

class StageErrorBoundary extends Component<
  { readonly fallback: ReactNode; readonly children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Fallback rendered cleanly
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function StudioTurntableDisc({ accentHex }: { readonly accentHex: string }) {
  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, -0.045, 0]} receiveShadow>
        <cylinderGeometry args={[1.55, 1.62, 0.09, 48]} />
        <meshStandardMaterial color="#768494" roughness={0.86} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.052, 0]} receiveShadow>
        <cylinderGeometry args={[1.66, 1.68, 0.065, 48]} />
        <meshStandardMaterial color="#25313E" roughness={0.45} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.42, 1.48, 48]} />
        <meshStandardMaterial color={accentHex} roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 0.945, 48]} />
        <meshStandardMaterial color="#586776" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function HeroRobotStage() {
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);
  const [presetId, setPresetId] = useState<HeroPresetId>('launcher');
  const [webglSupported] = useState(() => isWebGLAvailable());

  const activePreset =
    HERO_ROBOT_PRESETS.find((item) => item.id === presetId) ?? HERO_ROBOT_PRESETS[0];

  const fallbackCard = (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#E4EFEA]">
      <div className="w-11 h-11 rounded-xl bg-[#0F766E] text-white flex items-center justify-center mb-3 shadow-xs">
        <Box className="w-5 h-5" aria-hidden="true" />
      </div>
      <p className="font-heading text-sm font-bold text-[#132A27]">
        {t.home.fallbackTitle}
      </p>
    </div>
  );

  return (
    <div className="relative w-full h-[270px] sm:h-[340px] lg:h-[clamp(275px,calc(100vh-305px),450px)] rounded-2xl overflow-hidden border-[1.5px] border-[#1E3A36]/30 bg-gradient-to-b from-[#D2E8F5] via-[#ECF3F5] to-[#DFECE8] shadow-[0_3px_0_rgba(30,58,54,0.12)]">
      {/* Precision Lab Viewport Corner Brackets */}
      <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 z-10 w-3.5 h-3.5 border-t-[1.5px] border-l-[1.5px] border-[#0F766E]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 z-10 w-3.5 h-3.5 border-t-[1.5px] border-r-[1.5px] border-[#0F766E]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 z-10 w-3.5 h-3.5 border-b-[1.5px] border-l-[1.5px] border-[#0F766E]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 z-10 w-3.5 h-3.5 border-b-[1.5px] border-r-[1.5px] border-[#0F766E]/45" />

      <StageErrorBoundary fallback={fallbackCard}>
        {webglSupported ? (
          <Canvas
            shadows="percentage"
            dpr={[1, 2]}
            className="w-full h-full cursor-grab active:cursor-grabbing"
          >
            <PerspectiveCamera makeDefault position={[3.08, 2.02, 3.28]} fov={35} near={0.1} far={30} />
            <hemisphereLight args={['#FAFDFC', '#9FB4B4', 0.95]} />
            <directionalLight
              position={[-3.2, 5.8, 3.6]}
              intensity={1.65}
              color="#FFFDF8"
              castShadow
              shadow-mapSize={[1024, 1024]}
            />
            <directionalLight position={[4.5, 2.4, -1.2]} intensity={0.6} color="#D8ECFA" />
            <directionalLight position={[0.6, 3.2, -4.0]} intensity={0.7} color="#E6F4FE" />

            <Suspense fallback={null}>
              <StudioTurntableDisc accentHex={activePreset.accent} />
              <group scale={[0.92, 0.92, 0.92]}>
                <RobotAssembly configOverride={activePreset.config} disableSnap disablePulseRing />
              </group>
              <ContactShadows
                position={[0, 0.004, 0]}
                opacity={0.55}
                scale={2.6}
                blur={1.35}
                far={1.5}
                resolution={256}
                color="#0B1320"
              />
            </Suspense>

            <OrbitControls
              makeDefault
              autoRotate
              autoRotateSpeed={1.25}
              enableZoom={false}
              enablePan={false}
              minPolarAngle={0.48}
              maxPolarAngle={1.24}
              target={[0, 0.48, 0]}
            />
          </Canvas>
        ) : (
          fallbackCard
        )}
      </StageErrorBoundary>

      {/* Clean Hardware-Style Segmented Switcher */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F2EB]/95 backdrop-blur-sm border-[1.5px] border-[#1E3A36]/25 shadow-[0_2px_0_rgba(30,58,54,0.16)]">
        {HERO_ROBOT_PRESETS.map((item) => {
          const active = item.id === presetId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPresetId(item.id)}
              aria-pressed={active}
              className={`hw-keycap inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-code text-[11px] font-bold tracking-wide cursor-pointer border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#132A27] text-white border-[#132A27]'
                  : 'bg-white/90 hover:bg-white text-[#132A27] border-[#1E3A36]/15'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: item.accent }}
                aria-hidden="true"
              />
              <span>{t.home.presets[item.id]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
