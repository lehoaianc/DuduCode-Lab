import { beforeEach, describe, expect, it } from 'vitest';
import { computeRobotStats, validateManipulatorPairing } from '../../src/engine';
import { HERO_ROBOT_PRESETS } from '../../src/home';
import { en, vi } from '../../src/i18n';
import { useStudioStore } from '../../src/store/studioStore';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const key of Object.keys(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      keys.push(...collectKeys(val as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('Home App Launcher & Navigation Integration', () => {
  beforeEach(() => {
    useStudioStore.setState({
      locale: 'en',
      activeWorkspace: 'home',
      arenaMode: 'sandbox',
    });
  });

  it('opens on Home by default and switches smoothly across workspaces', () => {
    const initial = useStudioStore.getState();
    expect(initial.activeWorkspace).toBe('home');

    initial.setActiveWorkspace('cad');
    expect(useStudioStore.getState().activeWorkspace).toBe('cad');

    initial.setArenaMode('missions');
    initial.setActiveWorkspace('arena');
    expect(useStudioStore.getState().activeWorkspace).toBe('arena');
    expect(useStudioStore.getState().arenaMode).toBe('missions');

    initial.setActiveWorkspace('home');
    expect(useStudioStore.getState().activeWorkspace).toBe('home');
  });

  it('maintains complete EN/VI key parity for home and nav copy without sparkles', () => {
    expect(collectKeys(vi.nav as unknown as Record<string, unknown>)).toEqual(
      collectKeys(en.nav as unknown as Record<string, unknown>)
    );
    expect(collectKeys(vi.home as unknown as Record<string, unknown>)).toEqual(
      collectKeys(en.home as unknown as Record<string, unknown>)
    );

    const serialized = JSON.stringify({ en: en.home, vi: vi.home });
    expect(serialized).not.toContain('✨');
  });

  it('uses only valid robot configurations across the 3 hero stage presets', () => {
    expect(HERO_ROBOT_PRESETS).toHaveLength(3);
    for (const preset of HERO_ROBOT_PRESETS) {
      expect(validateManipulatorPairing(preset.config).valid).toBe(true);
      expect(computeRobotStats(preset.config).unlockedAPIs.length).toBeGreaterThan(0);
    }
  });
});
