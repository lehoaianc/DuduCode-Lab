import {
  Box,
  Globe,
  Grid2x2,
  Home,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ArenaWorkspace } from '../arena';
import { CadGarageWorkspace } from '../cad';
import { HomeLandingPage } from '../home';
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

  const isHome = activeWorkspace === 'home';
  const isCad = activeWorkspace === 'cad';
  const isSandbox = activeWorkspace === 'arena' && arenaMode === 'sandbox';
  const isMissions = activeWorkspace === 'arena' && arenaMode === 'missions';

  return (
    <div className="w-full hw-canvas-bg font-studio text-[#132A27] flex flex-col min-h-screen lg:h-screen lg:overflow-hidden">
      {/* Sleek Deep Studio Teal Header (~60px) */}
      <header className="min-h-[60px] shrink-0 sticky top-0 z-30 bg-[#0F766E] text-white border-b-2 border-[#0B5B55] shadow-[0_2px_10px_-3px_rgba(15,118,110,0.35)]">
        <div className="max-w-[1680px] mx-auto px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Clickable House Icon + DuduCode Lab Home Brand Button */}
          <button
            type="button"
            onClick={() => {
              setActiveWorkspace('home');
              triggerCue('click', '#FBBF24');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            aria-label={t.nav.homeAria}
            title={t.nav.homeAria}
            className="flex items-center gap-3 min-w-0 cursor-pointer rounded-xl pr-2 py-0.5 hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FBBF24] text-[#0B5B55] border border-[#D97706] border-b-[3px] flex items-center justify-center shadow-xs shrink-0">
              <Home className="w-5 h-5" aria-hidden="true" />
            </div>

            <h1 className="font-heading text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              {t.app.name}
            </h1>
          </button>

          {/* Center: Recessed Dark-Teal Mode Switch (3D CAD | Missions | Sandbox) */}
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
              <span>{t.nav.cadTab}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isMissions}
              onClick={() => {
                setArenaMode('missions');
                setActiveWorkspace('arena');
                triggerCue('click', '#0F766E');
              }}
              className={`hw-keycap inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap cursor-pointer border-b-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isMissions
                  ? 'bg-[#F6FAF8] text-[#0F766E] border-[#99F6E4] shadow-xs'
                  : 'bg-transparent border-transparent text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
              <span>{t.nav.missions}</span>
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
          </div>

          {/* Right: Home gets EN/VI + Start Building CTA; Workspaces keep Sound + EN/VI */}
          <div className="flex items-center gap-2">
            {!isHome && (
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
            )}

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

      {/* Main Content */}
      <main className="flex-1 min-h-0 flex flex-col">
        {isHome ? (
          <HomeLandingPage />
        ) : isCad ? (
          <CadGarageWorkspace />
        ) : (
          <ArenaWorkspace />
        )}
      </main>
    </div>
  );
}
