import { create } from 'zustand';
import { DEFAULT_LOCALE, type Locale } from '../i18n';
import { DEFAULT_EDITOR_MODE, type EditorMode } from '../editor';
import { DEFAULT_AUDIO_PREFERENCES } from '../utils';

export type StudioWorkspace = 'home' | 'cad' | 'arena';
export type ArenaRoomMode = 'sandbox' | 'missions';
export type CodeEditorTheme = 'dark' | 'light';

export const CODE_THEME_STORAGE_KEY = 'duducode-lab:code-theme:v1';

function readInitialCodeTheme(): CodeEditorTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(CODE_THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function persistCodeTheme(theme: CodeEditorTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CODE_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export interface StudioState {
  locale: Locale;
  soundEnabled: boolean;
  visualFirstMode: boolean;
  activeWorkspace: StudioWorkspace;
  arenaMode: ArenaRoomMode;
  editorMode: EditorMode;
  codeTheme: CodeEditorTheme;
  visualCueSeq: number;
  visualCueColor: string;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  toggleSound: () => void;
  toggleVisualFirstMode: () => void;
  setActiveWorkspace: (workspace: StudioWorkspace) => void;
  setArenaMode: (mode: ArenaRoomMode) => void;
  setEditorMode: (mode: EditorMode) => void;
  toggleCodeTheme: () => void;
  emitVisualCue: (color?: string) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  locale: DEFAULT_LOCALE,
  soundEnabled: DEFAULT_AUDIO_PREFERENCES.soundEnabled,
  visualFirstMode: DEFAULT_AUDIO_PREFERENCES.visualFirstMode,
  activeWorkspace: 'home',
  arenaMode: 'sandbox',
  editorMode: DEFAULT_EDITOR_MODE,
  codeTheme: readInitialCodeTheme(),
  visualCueSeq: 0,
  visualCueColor: '#7C3AED',
  setLocale: (locale) => set({ locale }),
  toggleLocale: () =>
    set((state) => ({ locale: state.locale === 'en' ? 'vi' : 'en' })),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  toggleVisualFirstMode: () =>
    set((state) => ({ visualFirstMode: !state.visualFirstMode })),
  setActiveWorkspace: (activeWorkspace) => set({ activeWorkspace }),
  setArenaMode: (arenaMode) => set({ arenaMode }),
  setEditorMode: (editorMode) => set({ editorMode }),
  toggleCodeTheme: () =>
    set((state) => {
      const next: CodeEditorTheme = state.codeTheme === 'dark' ? 'light' : 'dark';
      persistCodeTheme(next);
      return { codeTheme: next };
    }),
  emitVisualCue: (color = '#7C3AED') =>
    set((state) => ({
      visualCueSeq: state.visualCueSeq + 1,
      visualCueColor: color,
    })),
}));
