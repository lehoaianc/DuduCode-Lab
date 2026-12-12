export type EditorMode = 'blocks' | 'python';

export interface EditorTelemetrySnapshot {
  readonly tick: number;
  readonly activeLine: number | null;
  readonly mode: EditorMode;
}

export const DEFAULT_EDITOR_MODE: EditorMode = 'blocks';

export * from './commandCatalog';
export * from './errorFormatter';
export { CodingWorkspace } from './CodingWorkspace';
export { CommandHelperPalette } from './CommandHelperPalette';
export { DiagnosticsConsole } from './DiagnosticsConsole';
export { JavaExportModal } from './JavaExportModal';
export { PythonCodeEditor, type PythonCodeEditorHandle } from './PythonCodeEditor';
