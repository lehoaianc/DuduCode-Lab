import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import type { CodeEditorTheme } from '../store/studioStore';

export interface PythonCodeEditorHandle {
  insertSnippet: (snippet: string) => void;
  focusLine: (line: number) => void;
}

export interface PythonCodeEditorProps {
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly theme: CodeEditorTheme;
  readonly activeLine: number | null;
  readonly errorLines: readonly number[];
  readonly onRunShortcut?: () => void;
  readonly readOnly?: boolean;
  readonly resetKey?: string;
}

const KEYWORDS = new Set([
  'def',
  'if',
  'elif',
  'else',
  'while',
  'for',
  'in',
  'and',
  'or',
  'not',
  'True',
  'False',
  'None',
  'pass',
  'break',
  'continue',
]);

const BUILTINS = new Set(['range', 'wait', 'abs', 'min', 'max', 'print']);
const NAMESPACES = new Set([
  'wheels',
  'intake',
  'claw',
  'magnet',
  'catapult',
  'lift',
  'sensor',
  'color',
  'line',
  'gps',
  'mission',
  'key',
]);

const TOKEN_REGEX =
  /(#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;

function highlightLine(lineText: string, theme: CodeEditorTheme): ReactNode[] {
  if (lineText.length === 0) return ['\u00A0'];
  const nodes: ReactNode[] = [];
  let lastIdx = 0;
  TOKEN_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TOKEN_REGEX.exec(lineText)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(lineText.slice(lastIdx, match.index));
    }
    const token = match[0];
    let className = '';
    if (token.startsWith('#')) {
      className = theme === 'dark' ? 'text-[#6D9B93] italic' : 'text-[#5C7A74] italic';
    } else if (token.startsWith('"') || token.startsWith("'")) {
      className = theme === 'dark' ? 'text-[#86EFAC]' : 'text-[#15803D]';
    } else if (/^\d/.test(token)) {
      className = theme === 'dark' ? 'text-[#FDE68A]' : 'text-[#B45309]';
    } else if (KEYWORDS.has(token)) {
      className = theme === 'dark' ? 'text-[#FDBA74]' : 'text-[#C2410C]';
    } else if (BUILTINS.has(token)) {
      className = theme === 'dark' ? 'text-[#67E8F9]' : 'text-[#0F766E]';
    } else if (NAMESPACES.has(token)) {
      className = theme === 'dark' ? 'text-[#93C5FD]' : 'text-[#1D4ED8]';
    }

    nodes.push(
      className ? (
        <span key={match.index} className={className}>
          {token}
        </span>
      ) : (
        token
      )
    );
    lastIdx = match.index + token.length;
  }

  if (lastIdx < lineText.length) {
    nodes.push(lineText.slice(lastIdx));
  }
  return nodes;
}

export const PythonCodeEditor = forwardRef<PythonCodeEditorHandle, PythonCodeEditorProps>(
  function PythonCodeEditor(
    { value, onChange, theme, activeLine, errorLines, onRunShortcut, readOnly = false, resetKey },
    ref
  ) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    const lines = useMemo(() => value.split('\n'), [value]);
    const errorSet = useMemo(() => new Set(errorLines), [errorLines]);

    useEffect(() => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      scroller.scrollTop = 0;
      scroller.scrollLeft = 0;
    }, [resetKey]);

    useImperativeHandle(ref, () => ({
      insertSnippet: (snippet: string) => {
        const ta = textareaRef.current;
        const start = ta ? ta.selectionStart : value.length;
        const end = ta ? ta.selectionEnd : value.length;

        const before = value.slice(0, start);
        const after = value.slice(end);
        const lineStart = before.lastIndexOf('\n') + 1;
        const nextNl = value.indexOf('\n', end);
        const lineEnd = nextNl === -1 ? value.length : nextNl;
        const currentLineText = value.slice(lineStart, lineEnd);
        const indentMatch = currentLineText.match(/^[ \t]*/);
        const indent = indentMatch ? indentMatch[0] : '';

        const indentedSnippet = snippet
          .split('\n')
          .map((l) => `${indent}${l}`)
          .join('\n');

        let nextValue: string;
        let nextCursor: number;

        if (currentLineText.trim() === '' && start === end) {
          // Empty line: replace line cleanly
          const pre = value.slice(0, lineStart);
          const post = value.slice(lineEnd);
          nextValue = `${pre}${indentedSnippet}${post}`;
          nextCursor = pre.length + indentedSnippet.length;
        } else if (start === end) {
          // Insert on new line directly below current line
          const pre = value.slice(0, lineEnd);
          const post = value.slice(lineEnd);
          nextValue = `${pre}\n${indentedSnippet}${post}`;
          nextCursor = pre.length + 1 + indentedSnippet.length;
        } else {
          nextValue = `${before}${indentedSnippet}${after}`;
          nextCursor = before.length + indentedSnippet.length;
        }

        onChange(nextValue);
        requestAnimationFrame(() => {
          const el = textareaRef.current;
          if (!el) return;
          el.focus();
          el.setSelectionRange(nextCursor, nextCursor);
        });
      },

      focusLine: (line: number) => {
        const ta = textareaRef.current;
        if (!ta) return;
        const targetIdx = Math.max(0, Math.min(lines.length - 1, line - 1));
        let offset = 0;
        for (let i = 0; i < targetIdx; i++) {
          offset += lines[i].length + 1;
        }
        ta.focus();
        ta.setSelectionRange(offset, offset + lines[targetIdx].length);
        if (scrollRef.current) {
          scrollRef.current.scrollTop = Math.max(0, targetIdx * 21 - 42);
        }
      },
    }));

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        onRunShortcut?.();
        return;
      }

      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;

      if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          const lineStart = value.lastIndexOf('\n', start - 1) + 1;
          const segment = value.slice(lineStart, end);
          const dedented = segment.replace(/^ {1,4}/gm, '');
          const removed = segment.length - dedented.length;
          onChange(value.slice(0, lineStart) + dedented + value.slice(end));
          requestAnimationFrame(() => {
            ta.setSelectionRange(
              Math.max(lineStart, start - Math.min(4, removed)),
              Math.max(lineStart, end - removed)
            );
          });
        } else {
          const next = value.slice(0, start) + '    ' + value.slice(end);
          onChange(next);
          requestAnimationFrame(() => {
            ta.setSelectionRange(start + 4, start + 4);
          });
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const before = value.slice(0, start);
        const lineStart = before.lastIndexOf('\n') + 1;
        const currentLine = before.slice(lineStart);
        const baseIndent = currentLine.match(/^[ \t]*/)?.[0] ?? '';
        const extra = currentLine.trimEnd().endsWith(':') ? '    ' : '';
        const insertion = `\n${baseIndent}${extra}`;
        const next = value.slice(0, start) + insertion + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          const pos = start + insertion.length;
          ta.setSelectionRange(pos, pos);
        });
      }
    };

    const isDark = theme === 'dark';

    return (
      <div
        className={`relative flex flex-1 min-h-0 h-full overflow-hidden font-code text-[13px] leading-[21px] ${
          isDark ? 'bg-[#163038] text-[#ECFDF5]' : 'bg-[#F6FAF8] text-[#132A27]'
        }`}
      >
        <div
          ref={scrollRef}
          className={`flex-1 min-h-0 min-w-0 overflow-auto hw-scrollbar ${
            isDark ? 'hw-scrollbar-dark' : ''
          }`}
        >
          <div className="flex min-w-full min-h-full items-stretch">
            {/* Sticky Line Number Gutter */}
            <div
              aria-hidden="true"
              className={`sticky left-0 z-20 w-10 shrink-0 py-2.5 pr-2 text-right select-none border-r tabular-nums ${
                isDark
                  ? 'bg-[#11262D] text-[#6FA29A] border-[#1F424C]'
                  : 'bg-[#E8F1EE] text-[#4E6B66] border-[#C6DBD5]'
              }`}
            >
              {lines.map((_, idx) => {
                const lineNum = idx + 1;
                const isAct = activeLine === lineNum;
                const isErr = errorSet.has(lineNum);
                return (
                  <div
                    key={lineNum}
                    className={`h-[21px] pr-1 ${
                      isErr
                        ? 'text-[#EF4444] font-bold'
                        : isAct
                          ? isDark
                            ? 'text-[#FBBF24] font-bold'
                            : 'text-[#0F766E] font-bold'
                          : ''
                    }`}
                  >
                    {lineNum}
                  </div>
                );
              })}
            </div>

            {/* Single-Grid Synchronized Highlight Overlay + Editable Textarea */}
            <div className="grid flex-1 min-w-0">
              <pre
                aria-hidden="true"
                className="col-start-1 row-start-1 pointer-events-none m-0 py-2.5 px-3 whitespace-pre font-code text-[13px] leading-[21px] tracking-normal [tab-size:4] select-none"
              >
                {lines.map((lineText, idx) => {
                  const lineNum = idx + 1;
                  const isAct = activeLine === lineNum;
                  const isErr = errorSet.has(lineNum);
                  return (
                    <div
                      key={lineNum}
                      className={`h-[21px] -mx-3 px-3 ${
                        isErr
                          ? isDark
                            ? 'bg-[#EF4444]/20'
                            : 'bg-[#FEE2E2]/80'
                          : isAct
                            ? isDark
                              ? 'bg-[#FBBF24]/20 shadow-[inset_2px_0_0_#FBBF24]'
                              : 'bg-[#0F766E]/12 shadow-[inset_2px_0_0_#0F766E]'
                            : ''
                      }`}
                    >
                      {highlightLine(lineText, theme)}
                    </div>
                  );
                })}
              </pre>

              <textarea
                ref={textareaRef}
                value={value}
                readOnly={readOnly}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                aria-label="Python code editor"
                className={`col-start-1 row-start-1 relative z-10 w-full h-full min-h-full m-0 border-0 resize-none overflow-hidden bg-transparent py-2.5 px-3 font-code text-[13px] leading-[21px] tracking-normal [tab-size:4] whitespace-pre outline-none text-transparent ${
                  isDark
                    ? 'pb-code-textarea-dark caret-[#FBBF24]'
                    : 'pb-code-textarea caret-[#0F766E]'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }
);
