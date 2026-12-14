import { ArrowUpRight, ExternalLink } from 'lucide-react';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { playSynthCue } from '../utils/audioCue';
import { HeroRobotStage } from './HeroRobotStage';

function IsometricCubeMotif() {
  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      className="w-20 h-20 text-[#132A27]"
      aria-hidden="true"
    >
      <polygon
        points="44,10 74,27 74,61 44,78 14,61 14,27"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <polyline points="14,27 44,44 74,27" stroke="currentColor" strokeWidth="1.6" />
      <line x1="44" y1="44" x2="44" y2="78" stroke="currentColor" strokeWidth="1.6" />
      <line x1="44" y1="3" x2="44" y2="10" stroke="currentColor" strokeWidth="1.4" />
      <line x1="6" y1="65" x2="14" y2="61" stroke="currentColor" strokeWidth="1.4" />
      <line x1="82" y1="65" x2="74" y2="61" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="44" cy="44" r="3" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function WaypointFlagMotif() {
  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      className="w-20 h-20 text-[#132A27]"
      aria-hidden="true"
    >
      <path
        d="M12 68 C 28 68, 28 42, 46 42 C 62 42, 56 20, 70 20"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="4 4"
      />
      <circle cx="12" cy="68" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="46" cy="42" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <line x1="70" y1="12" x2="70" y2="48" stroke="currentColor" strokeWidth="1.7" />
      <polygon
        points="70,13 84,19 70,26"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArenaGridMotif() {
  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      className="w-20 h-20 text-[#132A27]"
      aria-hidden="true"
    >
      <rect x="12" y="12" width="64" height="64" stroke="currentColor" strokeWidth="1.6" />
      <line x1="33.3" y1="12" x2="33.3" y2="76" stroke="currentColor" strokeWidth="1.2" />
      <line x1="54.6" y1="12" x2="54.6" y2="76" stroke="currentColor" strokeWidth="1.2" />
      <line x1="12" y1="33.3" x2="76" y2="33.3" stroke="currentColor" strokeWidth="1.2" />
      <line x1="12" y1="54.6" x2="76" y2="54.6" stroke="currentColor" strokeWidth="1.2" />
      <rect x="18" y="59" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="65" cy="23" r="4.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function HomeLandingPage() {
  const {
    locale,
    soundEnabled,
    visualFirstMode,
    setActiveWorkspace,
    setArenaMode,
    emitVisualCue,
  } = useStudioStore();
  const t = getTranslations(locale);

  const cue = (color: string) => {
    playSynthCue('click', soundEnabled, visualFirstMode || !soundEnabled);
    emitVisualCue(color);
  };

  const modules = [
    {
      index: '01',
      title: t.nav.cadTab,
      description: t.home.launchers.cad,
      railColor: '#0F766E',
      indexColor: 'text-[#0F766E]',
      motif: <IsometricCubeMotif />,
      onClick: () => {
        cue('#0F766E');
        setActiveWorkspace('cad');
      },
    },
    {
      index: '02',
      title: t.nav.missions,
      description: t.home.launchers.missions,
      railColor: '#D97706',
      indexColor: 'text-[#B45309]',
      motif: <WaypointFlagMotif />,
      onClick: () => {
        cue('#D97706');
        setArenaMode('missions');
        setActiveWorkspace('arena');
      },
    },
    {
      index: '03',
      title: t.nav.sandbox,
      description: t.home.launchers.sandbox,
      railColor: '#2563EB',
      indexColor: 'text-[#1D4ED8]',
      motif: <ArenaGridMotif />,
      onClick: () => {
        cue('#2563EB');
        setArenaMode('sandbox');
        setActiveWorkspace('arena');
      },
    },
  ] as const;

  return (
    <div className="relative flex-1 min-h-0 flex flex-col justify-between hw-drafting-surface overflow-x-hidden">
      {/* Gentle warm studio glow behind the 3D robot stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 69% 40%, rgba(255, 253, 246, 0.78) 0%, rgba(234, 230, 220, 0) 60%)',
        }}
      />

      {/* Main Centered Editorial Studio Composition */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center">
        <div className="relative max-w-[1340px] w-full mx-auto px-6 sm:px-10 py-4 lg:py-5 flex flex-col justify-center gap-6 lg:gap-7">
          {/* Corner CAD Drafting Crosshairs */}
          <span aria-hidden="true" className="hidden lg:block pointer-events-none select-none absolute top-1 left-4 font-code text-xs text-[#0F766E]/35">+</span>
          <span aria-hidden="true" className="hidden lg:block pointer-events-none select-none absolute top-1 right-4 font-code text-xs text-[#0F766E]/35">+</span>
          <span aria-hidden="true" className="hidden lg:block pointer-events-none select-none absolute bottom-1 left-4 font-code text-xs text-[#0F766E]/35">+</span>
          <span aria-hidden="true" className="hidden lg:block pointer-events-none select-none absolute bottom-1 right-4 font-code text-xs text-[#0F766E]/35">+</span>

          {/* A. Upper Hero Zone (5 / 7 Asymmetric Split) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Left Column: Authentic Brand Centerpiece + Spec Strip */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-5 h-[2px] bg-[#0F766E]" aria-hidden="true" />
                <span className="font-code text-[11px] font-bold tracking-[0.18em] uppercase text-[#0F766E]">
                  {t.home.eyebrow}
                </span>
              </div>

              <h2 className="font-display text-4xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight text-[#132A27] leading-[1.03]">
                DuduCode <span className="text-[#0F766E]">Lab</span>
              </h2>

              <p className="text-[15px] sm:text-base font-medium text-[#36514C] leading-relaxed max-w-md">
                {t.home.subtitle}
              </p>

              {/* Hardware Spec Sheet Hairline Strip */}
              <div className="border-y border-[#132A27]/15 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-code text-[11px] sm:text-xs font-bold tracking-wider text-[#26423D]">
                <span>{t.home.specs.parts}</span>
                <span className="text-[#0F766E]/55" aria-hidden="true">/</span>
                <span>{t.home.specs.missions}</span>
                <span className="text-[#0F766E]/55" aria-hidden="true">/</span>
                <span>{t.home.specs.field}</span>
              </div>
            </div>

            {/* Right Column: Wide Precision-Framed 3D Robot Stage */}
            <div className="lg:col-span-7">
              <HeroRobotStage />
            </div>
          </div>

          {/* B. Lower 3-Column Horizontal Tactile Studio Dock (01 3D CAD · 02 Missions · 03 Sandbox) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 shrink-0">
            {modules.map((mod) => (
              <button
                key={mod.index}
                type="button"
                onClick={mod.onClick}
                className="group relative overflow-hidden flex flex-col text-left rounded-xl bg-[#F7F5EE] hover:bg-[#FCFBF7] border-[1.5px] border-[#1E3A36] shadow-[0_4px_0_#1E3A36] hover:-translate-y-0.5 hover:shadow-[0_6px_0_#1E3A36] active:translate-y-[2px] active:shadow-[0_1px_0_#1E3A36] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                {/* Top Hardware Accent Rail */}
                <div
                  className="h-1.5 w-full shrink-0"
                  style={{ backgroundColor: mod.railColor }}
                  aria-hidden="true"
                />

                {/* Subtle Monochrome Architectural Motif */}
                <div className="pointer-events-none absolute -bottom-2 -right-2 opacity-[0.12] group-hover:opacity-[0.22] transition-opacity">
                  {mod.motif}
                </div>

                <div className="relative w-full p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-code text-xs font-extrabold tracking-wider ${mod.indexColor}`}>
                      {mod.index}
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-[#4E6B66] group-hover:text-[#132A27] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="font-display text-lg sm:text-xl font-extrabold text-[#132A27] leading-tight">
                    {mod.title}
                  </div>

                  <p className="pr-12 text-xs sm:text-[13px] font-medium text-[#3F5B56] leading-snug">
                    {mod.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* C. Quiet Single-Line Footer */}
      <footer className="relative z-10 shrink-0 border-t border-[#132A27]/12 bg-[#E4DFD4]/80">
        <div className="max-w-[1340px] mx-auto px-6 sm:px-10 py-2.5 flex items-center justify-between font-code text-xs font-semibold text-[#4E6B66]">
          <span>{t.app.name}</span>
          <a
            href="https://github.com/lehoaianc/DuduCode-Lab"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-[#0F766E] transition-colors"
          >
            <span>{t.home.github}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
