import {
  Box,
  Cpu,
  Globe,
  Grid2x2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ArenaWorkspace } from '../arena';
import { CadGarageWorkspace } from '../cad';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { playSynthCue } from '../utils/audioCue';

export function StudioLayout() {
  const {
    locale,
    soundEnabled,
    visualFirstMode,
    activeWorkspace,
    arenaMode,
    toggleLocale,
    toggleSound,
    setActiveWorkspace,
    setArenaMode,
    emitVisualCue,
  } = useStudioStore();

  const t = getTranslations(locale);

  const triggerCue = (kind: 'click' | 'step' | 'run', color = '#0F766E') => {
    playSynthCue(kind, soundEnabled, visualFirstMode || !soundEnabled);
    emitVisualCue(color);
  };

  const isCad = activeWorkspace === 'cad';
  const isSandbox = activeWorkspace === 'arena' && arenaMode === 'sandbox';

  return (
    <div className="w-full hw-canvas-bg font-studio text-[#132A27] flex flex-col min-h-screen lg:h-screen lg:overflow-hidden">
      {/* Sleek Deep Studio Teal Header (~60px) */}
      <header className="min-h-[60px] sticky top-0 z-30 bg-[#0F766E] text-white border-b-2 border-[#0B5B55] shadow-[0_2px_10px_-3px_rgba(15,118,110,0.35)]">
        <div className="max-w-[1680px] mx-auto px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Amber-Gold DuduCode Emblem + Crisp White Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FBBF24] text-[#0B5B55] border border-[#D97706] border-b-[3px] flex items-center justify-center shadow-xs shrink-0">
              <Cpu className="w-5 h-5" aria-hidden="true" />
            </div>

            <h1 className="font-heading text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              {t.app.name}
            </h1>
          </div>

          {/* Center: Recessed Dark-Teal Mode Switch (3D CAD | Sandbox | Practice) */}
          <div
            role="tablist"
            aria-label="Workspace mode"
            className="bg-[#0B5B55] border border-white/15 rounded-xl p-1 inline-flex items-center gap-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isCad}
              onClick={() => {
                setActiveWorkspace('cad');
                triggerCue('click', '#0F766E');
              }}
              className={`hw-keycap inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap cursor-pointer border-b-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isCad
                  ? 'bg-[#F6FAF8] text-[#0F766E] border-[#99F6E4] shadow-xs'
                  : 'bg-transparent border-transparent text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Box className="w-4 h-4" aria-hidden="true" />
              <span>{t.nav.cad}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isSandbox}
              onClick={() => {
                setArenaMode('sandbox');
                setActiveWorkspace('arena');
                triggerCue('click', '#0F766E');
              }}
              className={`hw-keycap inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap cursor-pointer border-b-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isSandbox
                  ? 'bg-[#F6FAF8] text-[#0F766E] border-[#99F6E4] shadow-xs'
                  : 'bg-transparent border-transparent text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Grid2x2 className="w-4 h-4" aria-hidden="true" />
              <span>{t.nav.sandbox}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={false}
              disabled
              title={`${t.nav.practice} (${t.nav.soon})`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap text-teal-100/55 cursor-not-allowed"
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
              <span>{t.nav.practice}</span>
              <span className="font-code text-[10px] uppercase tracking-wider px-1.5 py-0 rounded bg-white/10 text-teal-100/80">
                {t.nav.soon}
              </span>
            </button>
          </div>

          {/* Right: Crisp Translucent-Light Sound & EN/VI Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                toggleSound();
                if (next) playSynthCue('click', true, visualFirstMode);
              }}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? t.accessibility.soundOn : t.accessibility.soundOff}
              title={soundEnabled ? t.accessibility.soundOn : t.accessibility.soundOff}
              className={`hw-keycap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[13px] font-bold whitespace-nowrap cursor-pointer border border-b-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                soundEnabled
                  ? 'bg-white/15 hover:bg-white/24 text-white border-white/25 border-b-black/25'
                  : 'bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border-[#FBBF24] border-b-[#D97706]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? t.accessibility.soundOn : t.accessibility.soundOff}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                toggleLocale();
                triggerCue('click');
              }}
              className="hw-keycap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-code text-xs font-bold tracking-wider bg-white/15 hover:bg-white/24 text-white border border-white/25 border-b-[3px] border-b-black/25 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Globe className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              <span>{t.accessibility.language}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 min-h-0 flex flex-col">
        {isCad ? <CadGarageWorkspace /> : <ArenaWorkspace />}
      </main>
    </div>
  );
}
