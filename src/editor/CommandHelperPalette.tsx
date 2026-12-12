import { Check, ChevronDown, ChevronUp, Copy, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { RobotConfig } from '../engine';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { playSynthCue } from '../utils/audioCue';
import { getCommandGroupsForRobot } from './commandCatalog';

export interface CommandHelperPaletteProps {
  readonly robotConfig: RobotConfig;
  readonly onInsertSnippet: (snippet: string) => void;
  readonly collapsed?: boolean;
  readonly onToggleCollapsed?: () => void;
}

export function CommandHelperPalette({
  robotConfig,
  onInsertSnippet,
  collapsed: controlledCollapsed,
  onToggleCollapsed,
}: CommandHelperPaletteProps) {
  const { locale, soundEnabled, visualFirstMode, emitVisualCue } = useStudioStore();
  const t = getTranslations(locale);

  const groups = useMemo(
    () => getCommandGroupsForRobot(robotConfig, locale),
    [robotConfig, locale]
  );

  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const collapsed = controlledCollapsed ?? internalCollapsed;
  const toggleCollapsed = onToggleCollapsed ?? (() => setInternalCollapsed((prev) => !prev));

  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [feedbackId, setFeedbackId] = useState<{ id: string; mode: 'insert' | 'copy' } | null>(null);

  useEffect(() => {
    if (selectedGroupId !== 'all' && !groups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId('all');
    }
  }, [groups, selectedGroupId]);

  useEffect(() => {
    if (!feedbackId) return;
    const timer = window.setTimeout(() => setFeedbackId(null), 1100);
    return () => window.clearTimeout(timer);
  }, [feedbackId]);

  const visibleGroups =
    selectedGroupId === 'all' ? groups : groups.filter((g) => g.id === selectedGroupId);

  const handleInsert = (cmdId: string, snippet: string, color: string) => {
    onInsertSnippet(snippet);
    setFeedbackId({ id: cmdId, mode: 'insert' });
    playSynthCue('click', soundEnabled, visualFirstMode || !soundEnabled);
    emitVisualCue(color);
  };

  const handleCopy = (e: React.MouseEvent, cmdId: string, snippet: string, color: string) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(snippet).catch(() => {});
    }
    setFeedbackId({ id: cmdId, mode: 'copy' });
    playSynthCue('click', soundEnabled, visualFirstMode || !soundEnabled);
    emitVisualCue(color);
  };

  return (
    <section
      aria-label={t.editor.commands.title}
      className={`flex flex-col bg-[#DDEBE7] ${collapsed ? 'shrink-0' : 'min-h-0 flex-1'}`}
    >
      {/* Header & Hardware Filter Bar */}
      <div className="px-3.5 py-2 bg-[#CFE0DB] border-b border-[#A6C9C1] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-heading text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
            {t.editor.commands.title}
          </span>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#F6FAF8] hover:bg-white text-[#3F5B56] hover:text-[#132A27] border border-[#B4D0C9] cursor-pointer transition-colors"
          >
            {collapsed ? (
              <>
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
                <span>{t.editor.commands.show}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
                <span>{t.editor.commands.hide}</span>
              </>
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedGroupId('all')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                selectedGroupId === 'all'
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#E8F1EE] text-[#3F5B56] hover:bg-white'
              }`}
            >
              {t.editor.commands.allGroups}
            </button>

            {groups.map((grp) => {
              const active = selectedGroupId === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSelectedGroupId(grp.id)}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#132A27] text-white'
                      : 'bg-[#F6FAF8] text-[#132A27] border border-[#B4D0C9] hover:bg-white'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: grp.color }}
                    aria-hidden="true"
                  />
                  <span>{grp.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hardware-Grouped Command Cards */}
      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-y-auto hw-scrollbar p-2.5 space-y-2.5">
          {visibleGroups.map((group) => (
            <div
              key={group.id}
              className="rounded-xl bg-[#F6FAF8] border border-[#B4D0C9] overflow-hidden shadow-2xs"
            >
              {/* Group Header */}
              <div className="px-3 py-1.5 bg-[#E8F1EE] border-b border-[#C6DBD5] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: group.color }}
                    aria-hidden="true"
                  />
                  <span className="font-heading text-xs font-extrabold text-[#132A27] truncate">
                    {group.title}
                  </span>
                </div>
              <span
                className="font-code text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white shrink-0"
                style={{ backgroundColor: group.color }}
              >
                {group.subtitle}
              </span>
            </div>

            {/* Passive Hardware Note OR Clickable Command List */}
            {group.passiveNote ? (
              <p className="px-3 py-2 text-xs font-medium text-[#3F5B56]">{group.passiveNote}</p>
            ) : (
              <div className="p-1.5 grid grid-cols-1 gap-1">
                {group.commands.map((cmd) => {
                  const isInserted = feedbackId?.id === cmd.id && feedbackId.mode === 'insert';
                  const isCopied = feedbackId?.id === cmd.id && feedbackId.mode === 'copy';
                  return (
                    <div
                      key={cmd.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleInsert(cmd.id, cmd.snippet, group.color)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleInsert(cmd.id, cmd.snippet, group.color);
                        }
                      }}
                      className="group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F0F9F7] border border-[#D4E6E1] hover:border-[#0F766E]/45 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="font-code text-[12px] font-bold text-[#132A27]">
                            {cmd.label}
                          </code>
                          {cmd.returns && (
                            <span className="font-code text-[10px] font-bold px-1.5 py-0 rounded bg-[#E8F1EE] text-[#0F766E] border border-[#B4D0C9]">
                              {cmd.returns}
                            </span>
                          )}
                          {cmd.paramHint && (
                            <span className="font-code text-[10px] text-[#4E6B66]">
                              ({cmd.paramHint})
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-medium text-[#3F5B56] truncate mt-0.5">
                          {cmd.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                            isInserted
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-[#E8F1EE] group-hover:bg-[#0F766E] text-[#0F766E] group-hover:text-white'
                          }`}
                        >
                          {isInserted ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>{t.editor.commands.inserted}</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>{t.editor.commands.insert}</span>
                            </>
                          )}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, cmd.id, cmd.snippet, group.color)}
                          title={t.editor.commands.copy}
                          aria-label={`${t.editor.commands.copy} ${cmd.label}`}
                          className="p-1.5 rounded-md bg-[#E8F1EE] hover:bg-[#CFE0DB] text-[#3F5B56] cursor-pointer"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
