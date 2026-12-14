import { FileCode2, Moon, RefreshCw, Sun } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  checkSourcePreFlight,
  parse,
  programMode,
  type PreFlightIssue,
  type RobotConfig,
  type RuntimeValue,
} from '../engine';
import { getTranslations } from '../i18n';
import { useSandboxStore } from '../store/sandboxStore';
import { useStudioStore } from '../store/studioStore';
import { generateStarterCode } from './commandCatalog';
import { CommandHelperPalette } from './CommandHelperPalette';
import { DiagnosticsConsole } from './DiagnosticsConsole';
import { JavaExportModal } from './JavaExportModal';
import { PythonCodeEditor, type PythonCodeEditorHandle } from './PythonCodeEditor';

export interface CodingWorkspaceProps {
  readonly robotConfig: RobotConfig;
  readonly activeLine: number | null;
  readonly runtimeError: {
    readonly key: PreFlightIssue['key'];
    readonly line: number;
    readonly params: PreFlightIssue['params'];
  } | null;
  readonly variables: Readonly<Record<string, RuntimeValue>>;
  readonly onRunShortcut: () => void;
  readonly codeOverride?: string;
  readonly onCodeChange?: (next: string) => void;
  readonly onLoadStarter?: () => void;
  readonly starterTitleOverride?: string;
  readonly editorResetKey?: string;
}

export function CodingWorkspace({
  robotConfig,
  activeLine,
  runtimeError,
  variables,
  onRunShortcut,
  codeOverride,
  onCodeChange,
  onLoadStarter,
  starterTitleOverride,
  editorResetKey,
}: CodingWorkspaceProps) {
  const editorRef = useRef<PythonCodeEditorHandle>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [javaOpen, setJavaOpen] = useState(false);
  const [commandsHidden, setCommandsHidden] = useState(false);
  const [infoPopoverPos, setInfoPopoverPos] = useState<
    { left: number; bottom?: number; top?: number } | null
  >(null);

  const { locale, codeTheme, toggleCodeTheme } = useStudioStore();
  const { code: sandboxCode, setCode: setSandboxCode, consoleLogs, clearConsoleLogs } =
    useSandboxStore();
  const code = codeOverride ?? sandboxCode;
  const t = getTranslations(locale);

  useEffect(() => {
    if (!infoPopoverPos) return;

    const handlePointerDown = (e: globalThis.MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (popoverRef.current?.contains(target)) return;
      if (target?.closest('[data-python-info-btn]')) return;
      setInfoPopoverPos(null);
    };

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInfoPopoverPos(null);
      }
    };

    const handleResize = () => setInfoPopoverPos(null);

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [infoPopoverPos]);

  const handleToggleInfoPopover = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (infoPopoverPos) {
      setInfoPopoverPos(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const popoverWidth = 290;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12));
    if (rect.top >= 84) {
      setInfoPopoverPos({ left, bottom: window.innerHeight - rect.top + 8 });
    } else {
      setInfoPopoverPos({ left, top: 8 });
    }
  };

  const preflight = useMemo(
    () => checkSourcePreFlight(code, robotConfig),
    [code, robotConfig]
  );

  const detectedMode = useMemo(() => {
    try {
      return programMode(parse(code));
    } catch {
      return 'autonomous' as const;
    }
  }, [code]);

  const errorLines = useMemo(() => {
    const set = new Set<number>(preflight.errors.map((e) => e.line));
    if (runtimeError) set.add(runtimeError.line);
    return [...set];
  }, [preflight.errors, runtimeError]);

  return (
    <section
      aria-label={t.editor.heading}
      className="hw-panel rounded-2xl overflow-hidden flex flex-col min-h-0 flex-1"
    >
      {/* Top Editor Header */}
      <div className="px-3.5 py-2 bg-[#CFE0DB] border-b border-[#A6C9C1] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-code text-xs font-bold px-2 py-0.5 rounded-md bg-[#163038] text-[#F6FAF8]">
            main.py
          </span>
          <span
            className={`font-code text-[11px] font-bold px-2 py-0.5 rounded-md border ${
              detectedMode === 'teleop'
                ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]'
                : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD]'
            }`}
          >
            {detectedMode === 'teleop' ? t.editor.modeTeleop : t.editor.modeAuto}
          </span>
          <button
            type="button"
            data-python-info-btn
            aria-label={t.editor.pythonInfoAria}
            aria-expanded={infoPopoverPos !== null}
            onClick={handleToggleInfoPopover}
            className={`w-5 h-5 shrink-0 rounded-full border font-code text-[11px] font-extrabold inline-flex items-center justify-center cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
              infoPopoverPos !== null
                ? 'bg-[#0F766E] text-white border-[#0F766E] ring-2 ring-[#0F766E]/25'
                : 'bg-[#E3F3F0] border-[#8FC7BE] text-[#0F766E] hover:bg-[#0F766E] hover:text-white hover:border-[#0F766E]'
            }`}
          >
            !
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (onLoadStarter) {
                onLoadStarter();
              } else {
                setSandboxCode(generateStarterCode(robotConfig, locale), false);
              }
            }}
            title={starterTitleOverride ?? t.editor.loadStarterTitle}
            className="hw-keycap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#F6FAF8] hover:bg-white text-[#0F766E] border border-[#B4D0C9] border-b-[2px] border-b-[#97BCB3] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{t.editor.loadStarter}</span>
          </button>

          <button
            type="button"
            onClick={() => setJavaOpen(true)}
            className="hw-keycap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#F6FAF8] hover:bg-white text-[#132A27] border border-[#B4D0C9] border-b-[2px] border-b-[#97BCB3] cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>{t.editor.ftcJava}</span>
          </button>

          <button
            type="button"
            onClick={toggleCodeTheme}
            title={codeTheme === 'dark' ? t.showcase.codeThemeLight : t.showcase.codeThemeDark}
            aria-label={codeTheme === 'dark' ? t.showcase.codeThemeLight : t.showcase.codeThemeDark}
            className="hw-keycap p-1.5 rounded-lg bg-[#F6FAF8] hover:bg-white text-[#132A27] border border-[#B4D0C9] border-b-[2px] border-b-[#97BCB3] cursor-pointer"
          >
            {codeTheme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Python Code Editor */}
      <div
        className={`flex flex-col overflow-hidden ${
          commandsHidden ? 'flex-1 min-h-[180px]' : 'h-[38%] min-h-[150px] max-h-[280px] shrink-0'
        }`}
      >
        <PythonCodeEditor
          ref={editorRef}
          value={code}
          onChange={(next) => {
            if (onCodeChange) {
              onCodeChange(next);
            } else {
              setSandboxCode(next, true);
            }
          }}
          theme={codeTheme}
          activeLine={activeLine}
          errorLines={errorLines}
          onRunShortcut={onRunShortcut}
          resetKey={editorResetKey}
        />
      </div>

      {/* Pre-Flight Diagnostics & Print Console */}
      <DiagnosticsConsole
        issues={preflight.errors}
        runtimeError={runtimeError}
        consoleLogs={consoleLogs}
        variables={variables}
        onFocusLine={(line) => editorRef.current?.focusLine(line)}
        onClearConsole={clearConsoleLogs}
      />

      {/* Dynamic Hardware-Grouped Sample Commands Palette Below Code Editor */}
      <CommandHelperPalette
        robotConfig={robotConfig}
        collapsed={commandsHidden}
        onToggleCollapsed={() => setCommandsHidden((prev) => !prev)}
        onInsertSnippet={(snippet) => editorRef.current?.insertSnippet(snippet)}
      />

      <JavaExportModal
        open={javaOpen}
        code={code}
        robotConfig={robotConfig}
        onClose={() => setJavaOpen(false)}
      />

      {infoPopoverPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={t.editor.pythonInfoAria}
            style={{
              position: 'fixed',
              left: infoPopoverPos.left,
              ...(infoPopoverPos.bottom !== undefined
                ? { bottom: infoPopoverPos.bottom }
                : { top: infoPopoverPos.top }),
              width: 290,
              zIndex: 50,
            }}
            className="rounded-xl overflow-hidden bg-[#F6FAF8] border-[1.5px] border-[#A6C9C1] shadow-[0_14px_32px_-8px_rgba(15,118,110,0.22),inset_0_1px_0_rgba(255,255,255,0.85)] text-left"
          >
            <div className="h-[2px] w-full bg-[#0F766E]" aria-hidden="true" />
            <p className="p-3 text-xs font-medium leading-snug text-[#132A27]">
              {t.editor.pythonSimplifiedNote}
            </p>
          </div>,
          document.body
        )}
    </section>
  );
}
