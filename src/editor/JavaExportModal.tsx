import { Check, Copy, Download, FileCode2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EngineError, parse, transpileToFtcJava, type RobotConfig } from '../engine';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';
import { formatEngineError } from './errorFormatter';

export interface JavaExportModalProps {
  readonly open: boolean;
  readonly code: string;
  readonly robotConfig: RobotConfig;
  readonly onClose: () => void;
}

export function JavaExportModal({ open, code, robotConfig, onClose }: JavaExportModalProps) {
  const [copied, setCopied] = useState(false);
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);

  const result = useMemo(() => {
    if (!open) return { ok: true as const, java: '' };
    try {
      const ast = parse(code);
      const java = transpileToFtcJava(ast, robotConfig);
      return { ok: true as const, java };
    } catch (err) {
      if (err instanceof EngineError) {
        return {
          ok: false as const,
          error: formatEngineError(err.key, err.line, err.params, locale),
        };
      }
      return { ok: false as const, error: String(err) };
    }
  }, [open, code, robotConfig, locale]);

  if (!open) return null;

  const handleCopy = () => {
    if (!result.ok) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(result.java).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const handleDownload = () => {
    if (!result.ok) return;
    const isTeleop = result.java.includes('@TeleOp');
    const filename = isTeleop ? 'DuduCodeTeleOp.java' : 'DuduCodeAutonomous.java';
    const blob = new Blob([result.java], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.editor.javaModal.title}
      className="fixed inset-0 z-50 bg-[#132A27]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl hw-panel rounded-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#CFE0DB] border-b border-[#A6C9C1] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <div>
              <h3 className="font-heading text-sm font-extrabold text-[#132A27]">
                {t.editor.javaModal.title}
              </h3>
              <p className="text-xs font-medium text-[#3F5B56]">{t.editor.javaModal.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.editor.javaModal.close}
            className="p-1.5 rounded-lg bg-[#F6FAF8] hover:bg-white border border-[#B4D0C9] text-[#132A27] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto bg-[#163038] text-[#ECFDF5] p-4 font-code text-xs leading-5 hw-scrollbar">
          {result.ok ? (
            <pre className="whitespace-pre">{result.java}</pre>
          ) : (
            <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#991B1B] font-studio font-semibold">
              {result.error}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#DDEBE7] border-t border-[#A6C9C1] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={!result.ok}
            onClick={handleCopy}
            className="hw-keycap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#F6FAF8] hover:bg-white text-[#132A27] border border-[#B4D0C9] border-b-[3px] border-b-[#97BCB3] cursor-pointer disabled:opacity-50"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.editor.javaModal.copied : t.editor.javaModal.copy}</span>
          </button>

          <button
            type="button"
            disabled={!result.ok}
            onClick={handleDownload}
            className="hw-keycap inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#0F766E] hover:bg-[#115E59] text-white border border-[#0B5B55] border-b-[3px] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.editor.javaModal.download}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
