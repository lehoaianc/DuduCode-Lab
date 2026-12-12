import { AlertTriangle, CheckCircle2, Terminal, Trash2, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PART_CATALOG,
  type PartId,
  type PreFlightIssue,
  type RuntimeValue,
} from '../engine';
import { getTranslations } from '../i18n';
import { useRobotStore } from '../store/robotStore';
import type { ConsoleLogEntry } from '../store/sandboxStore';
import { useStudioStore } from '../store/studioStore';
import { formatEngineError } from './errorFormatter';

export interface DiagnosticsConsoleProps {
  readonly issues: readonly PreFlightIssue[];
  readonly runtimeError: { readonly key: PreFlightIssue['key']; readonly line: number; readonly params: PreFlightIssue['params'] } | null;
  readonly consoleLogs: readonly ConsoleLogEntry[];
  readonly variables: Readonly<Record<string, RuntimeValue>>;
  readonly onFocusLine: (line: number) => void;
  readonly onClearConsole: () => void;
}

export function DiagnosticsConsole({
  issues,
  runtimeError,
  consoleLogs,
  variables,
  onFocusLine,
  onClearConsole,
}: DiagnosticsConsoleProps) {
  const [activeTab, setActiveTab] = useState<'problems' | 'console'>('problems');
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);
  const { config, setDrivetrain, setFrontTool, setTopTool, toggleSensor } = useRobotStore();

  const uniqueIssues = useMemo(() => {
    const seen = new Set<string>();
    const deduped: PreFlightIssue[] = [];
    for (const issue of issues) {
      const signature = `${issue.key}|${issue.line}|${issue.api ?? ''}|${JSON.stringify(issue.params)}`;
      if (!seen.has(signature)) {
        seen.add(signature);
        deduped.push(issue);
      }
    }
    return deduped;
  }, [issues]);

  const visibleRuntimeError = useMemo(() => {
    if (!runtimeError) return null;
    const isAlreadyInIssues = uniqueIssues.some(
      (issue) =>
        issue.key === runtimeError.key &&
        issue.line === runtimeError.line &&
        JSON.stringify(issue.params) === JSON.stringify(runtimeError.params)
    );
    return isAlreadyInIssues ? null : runtimeError;
  }, [runtimeError, uniqueIssues]);

  const totalProblems = uniqueIssues.length + (visibleRuntimeError ? 1 : 0);
  const varEntries = Object.entries(variables);

  const handleQuickMount = (partId: PartId) => {
    const part = PART_CATALOG[partId];
    if (part.slot === 'drivetrain') {
      setDrivetrain(part.id);
    } else if (part.slot === 'manipulator') {
      if (part.subSlot === 'front') setFrontTool(part.id);
      else setTopTool(part.id);
    } else if (part.slot === 'sensor') {
      if (!config.sensors[part.id]) {
        toggleSensor(part.id);
      }
    }
  };

  return (
    <div className="bg-[#E8F1EE] border-t border-b border-[#A6C9C1]">
      {/* Tab Header */}
      <div className="px-3 py-1 bg-[#CFE0DB] border-b border-[#A6C9C1] flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('problems')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
              activeTab === 'problems'
                ? 'bg-[#F6FAF8] text-[#132A27] shadow-2xs'
                : 'text-[#3F5B56] hover:text-[#132A27]'
            }`}
          >
            {totalProblems > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
            )}
            <span>{t.editor.tabs.problems}</span>
            <span
              className={`font-code px-1.5 rounded text-[10px] ${
                totalProblems > 0
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#DCFCE7] text-[#166534]'
              }`}
            >
              {totalProblems}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('console')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
              activeTab === 'console'
                ? 'bg-[#F6FAF8] text-[#132A27] shadow-2xs'
                : 'text-[#3F5B56] hover:text-[#132A27]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>{t.editor.tabs.console}</span>
            {consoleLogs.length > 0 && (
              <span className="font-code px-1.5 rounded text-[10px] bg-[#C6DBD5] text-[#0F766E]">
                {consoleLogs.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'console' && consoleLogs.length > 0 && (
          <button
            type="button"
            onClick={onClearConsole}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3F5B56] hover:text-[#132A27] cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t.editor.clearConsole}</span>
          </button>
        )}
      </div>

      {/* Body */}
      <div className="h-[88px] overflow-y-auto hw-scrollbar px-3 py-1.5 space-y-1">
        {activeTab === 'problems' ? (
          totalProblems === 0 ? (
            <div className="h-full flex items-center gap-2 text-xs font-medium text-[#166534]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.editor.preflightPassMessage}</span>
            </div>
          ) : (
            <>
              {visibleRuntimeError && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-xs text-[#991B1B]">
                  <button
                    type="button"
                    onClick={() => onFocusLine(visibleRuntimeError.line)}
                    className="text-left font-medium hover:underline cursor-pointer"
                  >
                    <span className="font-code font-bold mr-1.5">L{visibleRuntimeError.line}</span>
                    {formatEngineError(visibleRuntimeError.key, visibleRuntimeError.line, visibleRuntimeError.params, locale)}
                  </button>
                </div>
              )}

              {uniqueIssues.map((issue, idx) => (
                <div
                  key={`${issue.key}-${issue.line}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-xs text-[#92400E]"
                >
                  <button
                    type="button"
                    onClick={() => onFocusLine(issue.line)}
                    className="text-left font-medium hover:underline cursor-pointer"
                  >
                    <span className="font-code font-bold mr-1.5">L{issue.line}</span>
                    {formatEngineError(issue.key, issue.line, issue.params, locale)}
                  </button>

                  {issue.key === 'errors.preflight.missingPart' && issue.missingPartId && (
                    <button
                      type="button"
                      onClick={() => handleQuickMount(issue.missingPartId!)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      <Wrench className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {t.editor.mountPartAction.replace(
                          '{part}',
                          t.engine.parts[issue.missingPartId]
                        )}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </>
          )
        ) : (
          <div className="space-y-1">
            {varEntries.length > 0 && (
              <div className="flex flex-wrap gap-1 pb-1 border-b border-[#C6DBD5]">
                {varEntries.map(([name, val]) => (
                  <span
                    key={name}
                    className="font-code text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F6FAF8] border border-[#B4D0C9] text-[#0F766E]"
                  >
                    {name}={String(val)}
                  </span>
                ))}
              </div>
            )}
            {consoleLogs.length === 0 ? (
              <p className="text-xs font-medium text-[#4E6B66] py-2">
                {t.editor.emptyConsole}
              </p>
            ) : (
              consoleLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="font-code text-xs text-[#132A27] flex items-baseline gap-2"
                >
                  {entry.line !== null && (
                    <span className="text-[10px] font-bold text-[#4E6B66]">L{entry.line}</span>
                  )}
                  <span>{entry.text}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
