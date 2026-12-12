import type { EngineModuleManifest } from './types';

export * from './types';
export * from './errors';
export * from './robotCatalog';
export * from './robotGeometry';
export * from './interpreter';
export * from './preFlightChecker';
export * from './ftcJavaTranspiler';
export * from './physics2D';

export const ENGINE_MANIFEST: EngineModuleManifest = {
  pureTypeScript: true,
  subsystems: [
    'lexer',
    'parser',
    'ast',
    'tick-vm',
    'pre-flight-checker',
    'ftc-java-transpiler',
    'physics-2d-raycast',
  ],
} as const;
