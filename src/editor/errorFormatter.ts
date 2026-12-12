import type { EngineErrorKey, ErrorParams, PartId } from '../engine';
import { getTranslations, type Locale } from '../i18n';

function resolveNested(root: Record<string, unknown>, dotted: string): string | null {
  const parts = dotted.split('.');
  let current: unknown = root;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return null;
    }
  }
  return typeof current === 'string' ? current : null;
}

export function formatEngineError(
  key: EngineErrorKey,
  line: number,
  params: ErrorParams,
  locale: Locale
): string {
  const t = getTranslations(locale);
  const template =
    resolveNested(t.engine as unknown as Record<string, unknown>, key) ??
    `${key} (line ${line})`;

  const partsMap = t.engine.parts as Record<string, string>;

  const resolved: Record<string, string | number> = {
    ...params,
    line,
  };

  for (const field of ['part', 'front', 'top'] as const) {
    const raw = params[field];
    if (typeof raw === 'string' && raw in partsMap) {
      resolved[field] = partsMap[raw as PartId];
    }
  }

  return template.replace(/\{(\w+)\}/g, (match, token: string) => {
    if (token in resolved) {
      return String(resolved[token]);
    }
    return match;
  });
}
