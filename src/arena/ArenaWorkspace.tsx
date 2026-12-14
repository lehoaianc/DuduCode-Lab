import {
  Eraser,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Route,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CodingWorkspace,
  generateStarterCode,
} from '../editor';
import {
  DEFAULT_TICK_HZ,
  EngineError,
  Physics2DWorld,
  TickVM,
  checkPreFlight,
  countCodeLines,
  parse,
  type ArenaObject,
  type EngineErrorKey,
  type ErrorParams,
  type GhostWaypoint,
  type ProjectileSnapshot,
  type RobotSnapshot,
  type RuntimeValue,
  type SensorReadingsSnapshot,
  type Telemetry,
} from '../engine';
import { getTranslations } from '../i18n';
import {
  MissionBriefDeck,
  MissionCompleteBanner,
  MissionHeaderBar,
  createMissionTracker,
  evaluateHardwareReadiness,
  evaluateMissionProgress,
  getMissionById,
  type MissionEvaluationResult,
  type MissionProgressTracker,
} from '../missions';
import { useMissionStore } from '../store/missionStore';
import { useRobotStore } from '../store/robotStore';
import { useSandboxStore, type SimSpeedMultiplier } from '../store/sandboxStore';
import { useStudioStore } from '../store/studioStore';
import { playSynthCue } from '../utils/audioCue';
import { ArenaViewport3D } from './ArenaViewport3D';
import { FieldToolkitBar } from './FieldToolkitBar';
import { GamepadPanel } from './GamepadPanel';
import { TelemetryStrip } from './TelemetryStrip';
import { compileFieldToArenaConfig } from './fieldTypes';

type SimStatus = 'idle' | 'running' | 'paused' | 'completed' | 'error';

interface FrameSnapshot {
  readonly robotSnapshot: RobotSnapshot;
  readonly sensorReadings: SensorReadingsSnapshot;
  readonly objects: readonly ArenaObject[];
  readonly projectiles: readonly ProjectileSnapshot[];
  readonly ghostTrail: readonly GhostWaypoint[];
  readonly goalScores: Readonly<Record<string, number>>;
  readonly telemetry: Telemetry;
}

function captureWorldFrame(world: Physics2DWorld): FrameSnapshot {
  return {
    robotSnapshot: world.getRobotSnapshot(),
    sensorReadings: world.getSensorReadings(),
    objects: world.getObjects().map((o) => ({ ...o })),
    projectiles: world.getProjectiles(),
    ghostTrail: [...world.getGhostTrail()],
    goalScores: world.getGoalScores(),
    telemetry: world.getTelemetry(),
  };
}

const FIXED_DT = 1 / DEFAULT_TICK_HZ;
const SPEED_OPTIONS: readonly SimSpeedMultiplier[] = [0.5, 1, 2];

function normalizeGamepadDomKey(rawKey: string): string | null {
  if (rawKey === ' ') return 'SPACE';
  if (rawKey === 'ArrowUp') return 'UP';
  if (rawKey === 'ArrowDown') return 'DOWN';
  if (rawKey === 'ArrowLeft') return 'LEFT';
  if (rawKey === 'ArrowRight') return 'RIGHT';
  const up = rawKey.toUpperCase();
  if (['W', 'A', 'S', 'D', 'Q', 'E', 'R'].includes(up)) return up;
  return null;
}

function readHardwareGamepadState(): { connected: boolean; keys: Set<string> } {
  const keys = new Set<string>();
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return { connected: false, keys };
  }
  const pads = navigator.getGamepads();
  let connected = false;
  for (const pad of pads) {
    if (!pad || !pad.connected) continue;
    connected = true;
    const axX = pad.axes[0] ?? 0;
    const axY = pad.axes[1] ?? 0;
    const axStrafe = pad.axes[2] ?? 0;
    const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);

    if (axY < -0.35 || btn(12)) keys.add('W');
    if (axY > 0.35 || btn(13)) keys.add('S');
    if (axX < -0.35 || btn(14)) keys.add('A');
    if (axX > 0.35 || btn(15)) keys.add('D');
    if (axStrafe < -0.4 || btn(4)) keys.add('Q');
    if (axStrafe > 0.4 || btn(5)) keys.add('E');
    if (btn(0)) keys.add('SPACE');
    if (btn(1)) keys.add('R');
  }
  return { connected, keys };
}

export function ArenaWorkspace() {
  const {
    locale,
    soundEnabled,
    visualFirstMode,
    arenaMode,
    setActiveWorkspace,
    emitVisualCue,
  } = useStudioStore();
  const isMissions = arenaMode === 'missions';

  const robotConfig = useRobotStore((s) => s.config);
  const robotStats = useRobotStore((s) => s.stats);
  const t = getTranslations(locale);

  const {
    layout: sandboxLayout,
    showTrail,
    code: sandboxCode,
    codeDirty: sandboxCodeDirty,
    speedMultiplier,
    toggleShowTrail,
    setCode: setSandboxCode,
    setSpeedMultiplier,
    clearElements,
    appendConsoleLog,
    clearConsoleLogs,
  } = useSandboxStore();

  const {
    activeMissionId,
    completedMissionIds,
    missionCodes,
    selectMission,
    selectPrevMission,
    selectNextMission,
    setMissionCode,
    loadStarterCode,
    markMissionCompleted,
  } = useMissionStore();

  const activeMission = getMissionById(activeMissionId);
  const activeLayout = isMissions ? activeMission.layout : sandboxLayout;
  const activeCode = isMissions ? (missionCodes[activeMission.id] ?? '') : sandboxCode;
  const hardwareReadiness = evaluateHardwareReadiness(robotConfig, activeMission);

  const [simStatus, setSimStatus] = useState<SimStatus>('idle');
  const [isSettling, setIsSettling] = useState(false);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [variables, setVariables] = useState<Readonly<Record<string, RuntimeValue>>>({});
  const [runtimeError, setRuntimeError] = useState<{
    readonly key: EngineErrorKey;
    readonly line: number;
    readonly params: ErrorParams;
  } | null>(null);
  const [animTimeSec, setAnimTimeSec] = useState(0);
  const [gamepadOpen, setGamepadOpen] = useState(false);
  const [hwGamepadConnected, setHwGamepadConnected] = useState(false);
  const [activeGamepadKeys, setActiveGamepadKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [missionBannerVisible, setMissionBannerVisible] = useState(false);

  const worldRef = useRef<Physics2DWorld>(
    new Physics2DWorld(robotConfig, compileFieldToArenaConfig(activeLayout, { infiniteBattery: true }))
  );
  const vmRef = useRef<TickVM | null>(null);
  const virtualKeysRef = useRef<Set<string>>(new Set());
  const windowKeysRef = useRef<Set<string>>(new Set());
  const hwKeysRef = useRef<Set<string>>(new Set());
  const mergedKeysRef = useRef<Set<string>>(new Set());
  const manualTailTicksRef = useRef(0);
  const missionTrackerRef = useRef<MissionProgressTracker>(createMissionTracker());
  const missionCompletedThisRunRef = useRef(false);
  const runUsedDriveRef = useRef(false);

  const [frame, setFrame] = useState<FrameSnapshot>(() => captureWorldFrame(worldRef.current));
  const [missionEval, setMissionEval] = useState<MissionEvaluationResult>(() =>
    evaluateMissionProgress(activeMission, worldRef.current, missionTrackerRef.current)
  );

  const triggerCue = useCallback(
    (kind: 'click' | 'step' | 'run' | 'success', color = '#0F766E') => {
      playSynthCue(kind, soundEnabled, visualFirstMode || !soundEnabled);
      emitVisualCue(color);
    },
    [soundEnabled, visualFirstMode, emitVisualCue]
  );

  const syncMissionEvaluation = useCallback(
    (world: Physics2DWorld, options: { readonly isSettled?: boolean; readonly allowComplete?: boolean } = {}) => {
      if (!isMissions) return;
      const nextEval = evaluateMissionProgress(activeMission, world, missionTrackerRef.current, {
        isSettled: options.isSettled,
      });
      setMissionEval(nextEval);

      if (options.allowComplete && nextEval.allComplete && !missionCompletedThisRunRef.current) {
        missionCompletedThisRunRef.current = true;
        markMissionCompleted(activeMission.id);
        setMissionBannerVisible(true);
        triggerCue('success', '#16A34A');
      }
    },
    [isMissions, activeMission, markMissionCompleted, triggerCue]
  );

  const syncMergedKeys = useCallback(() => {
    const next = new Set<string>([
      ...virtualKeysRef.current,
      ...windowKeysRef.current,
      ...hwKeysRef.current,
    ]);
    const prev = mergedKeysRef.current;
    let changed = next.size !== prev.size;
    if (!changed) {
      for (const k of next) {
        if (!prev.has(k)) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;

    mergedKeysRef.current = next;
    setActiveGamepadKeys(next);
  }, []);

  const handleManualActionPulse = useCallback(
    (action: 'primary' | 'secondary' | 'liftUp' | 'liftDown') => {
      if (simStatus !== 'idle') return;
      const world = worldRef.current;
      const snap = world.getRobotSnapshot();

      if (action === 'primary') {
        if (robotConfig.frontTool === 'servo_claw') {
          world.callApi(snap.clawClosed ? 'claw.release' : 'claw.grab', []);
        } else if (robotConfig.frontTool === 'roller_intake') {
          world.callApi(snap.intakeActive ? 'intake.off' : 'intake.on', []);
        } else if (robotConfig.frontTool === 'magnetic_picker') {
          if (snap.magnetActive) {
            world.callApi('magnet.off', []);
          } else {
            if (!snap.magnetLowered) world.callApi('magnet.down', []);
            world.callApi('magnet.on', []);
          }
        }
      } else if (action === 'secondary') {
        if (robotConfig.frontTool === 'servo_claw') {
          world.callApi('claw.release', []);
        } else if (
          robotConfig.frontTool === 'roller_intake' &&
          robotConfig.topTool !== 'catapult_launcher'
        ) {
          world.callApi('intake.reverse', []);
        } else if (robotConfig.frontTool === 'magnetic_picker') {
          world.callApi(snap.magnetLowered ? 'magnet.up' : 'magnet.down', []);
        }
      } else if (action === 'liftUp') {
        if (robotConfig.topTool === 'linear_slide_lift') {
          world.callApi('lift.set_level', [Math.min(2, snap.liftLevel + 1)]);
        } else if (robotConfig.topTool === 'catapult_launcher') {
          world.callApi('catapult.launch', []);
        }
      } else if (action === 'liftDown') {
        if (robotConfig.topTool === 'linear_slide_lift') {
          world.callApi('lift.set_level', [Math.max(0, snap.liftLevel - 1)]);
        }
      }

      manualTailTicksRef.current = 18;
      setFrame(captureWorldFrame(world));
      triggerCue('click', '#0F766E');
    },
    [simStatus, robotConfig.frontTool, robotConfig.topTool, triggerCue]
  );

  const handleVirtualKeyChange = useCallback(
    (key: string, pressed: boolean) => {
      if (pressed) virtualKeysRef.current.add(key);
      else virtualKeysRef.current.delete(key);
      syncMergedKeys();
    },
    [syncMergedKeys]
  );

  // Keep starter code synced when user hasn't manually edited code in Sandbox
  useEffect(() => {
    if (!sandboxCodeDirty) {
      setSandboxCode(generateStarterCode(robotConfig, locale), false);
    }
  }, [robotConfig, locale, sandboxCodeDirty, setSandboxCode]);

  // Reset simulation cleanly when switching between Sandbox <-> Missions or switching mission
  useEffect(() => {
    vmRef.current = null;
    setSimStatus('idle');
    setIsSettling(false);
    setActiveLine(null);
    setVariables({});
    setRuntimeError(null);
    setMissionBannerVisible(false);
    missionTrackerRef.current = createMissionTracker();
    missionCompletedThisRunRef.current = false;
    if (isMissions) {
      setGamepadOpen(false);
    }
  }, [isMissions, activeMission.id]);

  // If 3D CAD robot config changes during/after a run, return cleanly to idle preview
  useEffect(() => {
    setSimStatus((prev) => (prev === 'idle' ? prev : 'idle'));
    setIsSettling(false);
    vmRef.current = null;
    setActiveLine(null);
    setVariables({});
    setRuntimeError(null);
    setMissionBannerVisible(false);
    missionTrackerRef.current = createMissionTracker();
    missionCompletedThisRunRef.current = false;
  }, [robotConfig]);

  // Sync Physics2DWorld whenever idle and layout or robotConfig changes
  useEffect(() => {
    if (simStatus !== 'idle') return;
    const nextWorld = new Physics2DWorld(
      robotConfig,
      compileFieldToArenaConfig(activeLayout, { infiniteBattery: true })
    );
    worldRef.current = nextWorld;
    setFrame(captureWorldFrame(nextWorld));
    if (isMissions) {
      missionTrackerRef.current = createMissionTracker();
      setMissionEval(
        evaluateMissionProgress(activeMission, nextWorld, missionTrackerRef.current)
      );
    }
  }, [simStatus, robotConfig, activeLayout, isMissions, activeMission]);

  const initializeRun = useCallback((): boolean => {
    let program;
    try {
      program = parse(activeCode);
    } catch (err) {
      if (err instanceof EngineError) {
        setRuntimeError({ key: err.key, line: err.line, params: err.params });
        setActiveLine(err.line);
        setSimStatus('error');
        triggerCue('click', '#EF4444');
        return false;
      }
      throw err;
    }

    const preflight = checkPreFlight(program, robotConfig);
    if (!preflight.ok) {
      setRuntimeError(null);
      setActiveLine(preflight.errors[0]?.line ?? null);
      triggerCue('click', '#D97706');
      return false;
    }

    clearConsoleLogs();
    setRuntimeError(null);
    setMissionBannerVisible(false);
    missionTrackerRef.current = createMissionTracker();
    missionCompletedThisRunRef.current = false;
    runUsedDriveRef.current =
      preflight.usedApis.includes('wheels.drive') ||
      preflight.usedApis.includes('wheels.strafe');

    const freshWorld = new Physics2DWorld(
      robotConfig,
      compileFieldToArenaConfig(activeLayout, { infiniteBattery: true })
    );
    freshWorld.setLineCount(countCodeLines(activeCode));
    freshWorld.setPrintHandler((text) => {
      appendConsoleLog(text, vmRef.current?.currentLine ?? null);
    });

    worldRef.current = freshWorld;
    vmRef.current = new TickVM(program, freshWorld);
    setActiveLine(null);
    setVariables({});
    setFrame(captureWorldFrame(freshWorld));
    if (isMissions) {
      setMissionEval(
        evaluateMissionProgress(activeMission, freshWorld, missionTrackerRef.current)
      );
    }
    return true;
  }, [
    activeCode,
    robotConfig,
    activeLayout,
    isMissions,
    activeMission,
    clearConsoleLogs,
    appendConsoleLog,
    triggerCue,
  ]);

  const handleRunOrPause = useCallback(() => {
    if (simStatus === 'running') {
      setSimStatus('paused');
      triggerCue('click', '#D97706');
      return;
    }
    if (simStatus === 'paused' && vmRef.current) {
      setSimStatus('running');
      triggerCue('run', '#16A34A');
      return;
    }
    setIsSettling(false);
    if (initializeRun()) {
      setSimStatus('running');
      triggerCue('run', '#16A34A');
    }
  }, [simStatus, initializeRun, triggerCue]);

  const handleReset = useCallback(() => {
    vmRef.current = null;
    setSimStatus('idle');
    setIsSettling(false);
    setActiveLine(null);
    setVariables({});
    setRuntimeError(null);
    setMissionBannerVisible(false);
    missionTrackerRef.current = createMissionTracker();
    missionCompletedThisRunRef.current = false;
    const freshWorld = new Physics2DWorld(
      robotConfig,
      compileFieldToArenaConfig(activeLayout, { infiniteBattery: true })
    );
    worldRef.current = freshWorld;
    setFrame(captureWorldFrame(freshWorld));
    if (isMissions) {
      setMissionEval(
        evaluateMissionProgress(activeMission, freshWorld, missionTrackerRef.current)
      );
    }
    triggerCue('click', '#0F766E');
  }, [robotConfig, activeLayout, isMissions, activeMission, triggerCue]);

  const handleOpenCad = useCallback(() => {
    setActiveWorkspace('cad');
    triggerCue('click', '#0F766E');
  }, [setActiveWorkspace, triggerCue]);

  // Fixed-timestep rAF simulation loop
  useEffect(() => {
    if (simStatus !== 'running') return;
    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      acc += rawDt * speedMultiplier;

      const vm = vmRef.current;
      const world = worldRef.current;
      if (!vm) return;

      let stepped = false;
      let steps = 0;
      let nextStatus: SimStatus | null = null;
      let nextErr: { key: EngineErrorKey; line: number; params: ErrorParams } | null = null;
      let latestLine: number | null = vm.currentLine;

      while (acc >= FIXED_DT && steps < 4) {
        acc -= FIXED_DT;
        steps += 1;
        stepped = true;

        const tickRes = vm.tick(FIXED_DT);
        world.step(FIXED_DT);
        latestLine = tickRes.currentLine;

        if (tickRes.status === 'completed') {
          if (world.getTelemetry().elapsedTime < 0.08 && runUsedDriveRef.current) {
            appendConsoleLog(t.editor.instantStopDriveTip, null);
          }
          world.stopDrive();
          nextStatus = 'completed';
          break;
        }
        if (tickRes.status === 'error' && tickRes.error) {
          world.stopDrive();
          nextStatus = 'error';
          nextErr = {
            key: tickRes.error.key,
            line: tickRes.error.line,
            params: tickRes.error.params,
          };
          break;
        }
      }

      if (stepped) {
        setActiveLine(latestLine);
        setVariables(vm.getVariables());
        setFrame(captureWorldFrame(world));
        setAnimTimeSec((prev) => prev + steps * FIXED_DT);
        syncMissionEvaluation(world, {
          isSettled: nextStatus === 'completed' && !world.hasActiveSettleWork(),
          allowComplete: true,
        });
      }

      if (nextErr) setRuntimeError(nextErr);
      if (nextStatus) {
        setSimStatus(nextStatus);
        if (nextStatus === 'completed' && world.hasActiveSettleWork()) {
          setIsSettling(true);
        }
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [simStatus, speedMultiplier, syncMissionEvaluation, appendConsoleLog, t.editor.instantStopDriveTip]);

  // Post-completion physics settle loop (lets launched projectiles, catapult reload,
  // ramp transfer balls, and braking motion finish smoothly after script EOF)
  useEffect(() => {
    if (simStatus !== 'completed' || !isSettling) return;
    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;
    let settleElapsed = 0;
    const MAX_SETTLE_SEC = 2.5;

    const settleLoop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      acc += rawDt * speedMultiplier;

      const world = worldRef.current;
      let stepped = false;
      let steps = 0;
      while (acc >= FIXED_DT && steps < 4 && settleElapsed < MAX_SETTLE_SEC) {
        acc -= FIXED_DT;
        steps += 1;
        stepped = true;
        settleElapsed += FIXED_DT;
        world.step(FIXED_DT);
        if (!world.hasActiveSettleWork()) break;
      }

      if (stepped) {
        setFrame(captureWorldFrame(world));
        setAnimTimeSec((prev) => prev + steps * FIXED_DT);
        const settledNow = !world.hasActiveSettleWork() || settleElapsed >= MAX_SETTLE_SEC;
        syncMissionEvaluation(world, { isSettled: settledNow, allowComplete: true });
      }

      if (!world.hasActiveSettleWork() || settleElapsed >= MAX_SETTLE_SEC) {
        setIsSettling(false);
        return;
      }

      rafId = window.requestAnimationFrame(settleLoop);
    };

    rafId = window.requestAnimationFrame(settleLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [simStatus, isSettling, speedMultiplier, syncMissionEvaluation]);

  // Global keyboard listener when Virtual Gamepad panel is open (skips text inputs/code editor)
  useEffect(() => {
    if (!gamepadOpen) {
      windowKeysRef.current.clear();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        target.closest('textarea, input, select, [contenteditable="true"]')
      ) {
        return;
      }
      const norm = normalizeGamepadDomKey(e.key);
      if (!norm) return;
      e.preventDefault();

      const wasPressed = windowKeysRef.current.has(norm);
      if (!wasPressed && simStatus === 'idle') {
        if (norm === 'SPACE') handleManualActionPulse('primary');
        else if (norm === 'R') handleManualActionPulse('secondary');
        else if (norm === 'E' && robotConfig.drivetrain !== 'mecanum') {
          handleManualActionPulse('liftUp');
        } else if (norm === 'Q' && robotConfig.drivetrain !== 'mecanum') {
          handleManualActionPulse('liftDown');
        }
      }

      windowKeysRef.current.add(norm);
      syncMergedKeys();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const norm = normalizeGamepadDomKey(e.key);
      if (!norm) return;
      if (windowKeysRef.current.has(norm)) {
        windowKeysRef.current.delete(norm);
        syncMergedKeys();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      windowKeysRef.current.clear();
      syncMergedKeys();
    };
  }, [gamepadOpen, simStatus, robotConfig.drivetrain, handleManualActionPulse, syncMergedKeys]);

  // Direct Drive loop + USB/Bluetooth Gamepad polling when Gamepad is open
  useEffect(() => {
    if (!gamepadOpen) {
      if (hwGamepadConnected) setHwGamepadConnected(false);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;
    let prevHwAction: { space: boolean; r: boolean; q: boolean; e: boolean } = {
      space: false,
      r: false,
      q: false,
      e: false,
    };

    const tickGamepad = (now: number) => {
      const hw = readHardwareGamepadState();
      if (hw.connected !== hwGamepadConnected) {
        setHwGamepadConnected(hw.connected);
      }
      hwKeysRef.current = hw.keys;
      syncMergedKeys();

      if (simStatus === 'idle' && gamepadOpen) {
        const spaceNow = hw.keys.has('SPACE');
        const rNow = hw.keys.has('R');
        const qNow = hw.keys.has('Q');
        const eNow = hw.keys.has('E');
        if (spaceNow && !prevHwAction.space) handleManualActionPulse('primary');
        if (rNow && !prevHwAction.r) handleManualActionPulse('secondary');
        if (eNow && !prevHwAction.e && robotConfig.drivetrain !== 'mecanum') {
          handleManualActionPulse('liftUp');
        }
        if (qNow && !prevHwAction.q && robotConfig.drivetrain !== 'mecanum') {
          handleManualActionPulse('liftDown');
        }
        prevHwAction = { space: spaceNow, r: rNow, q: qNow, e: eNow };

        const keys = mergedKeysRef.current;
        const fwd = keys.has('W') || keys.has('UP');
        const back = keys.has('S') || keys.has('DOWN');
        const left = keys.has('A') || keys.has('LEFT');
        const right = keys.has('D') || keys.has('RIGHT');
        const strafeL = keys.has('Q') && robotConfig.drivetrain === 'mecanum';
        const strafeR = keys.has('E') && robotConfig.drivetrain === 'mecanum';

        const drivePct = fwd === back ? 0 : fwd ? 85 : -85;
        const turnDir: -1 | 0 | 1 = left === right ? 0 : left ? 1 : -1;
        const strafePct = strafeL === strafeR ? 0 : strafeR ? 80 : -80;

        const world = worldRef.current;
        const snap = world.getRobotSnapshot();
        const isMoving =
          drivePct !== 0 ||
          turnDir !== 0 ||
          strafePct !== 0 ||
          Math.hypot(snap.vx, snap.vy) > 0.005 ||
          world.getProjectiles().length > 0 ||
          !world.isActionComplete() ||
          manualTailTicksRef.current > 0;

        const rawDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;

        if (isMoving) {
          acc += rawDt * speedMultiplier;
          let stepped = false;
          let steps = 0;
          while (acc >= FIXED_DT && steps < 4) {
            acc -= FIXED_DT;
            steps += 1;
            stepped = true;
            world.setManualDrive(drivePct, turnDir, strafePct, FIXED_DT);
            world.step(FIXED_DT);
            if (manualTailTicksRef.current > 0) {
              manualTailTicksRef.current -= 1;
            }
          }
          if (stepped) {
            setFrame(captureWorldFrame(world));
            setAnimTimeSec((prev) => prev + steps * FIXED_DT);
          }
        } else {
          acc = 0;
        }
      } else {
        lastTs = now;
      }

      rafId = window.requestAnimationFrame(tickGamepad);
    };

    rafId = window.requestAnimationFrame(tickGamepad);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    gamepadOpen,
    simStatus,
    speedMultiplier,
    robotConfig.drivetrain,
    hwGamepadConnected,
    syncMergedKeys,
    handleManualActionPulse,
  ]);

  const totalScored = Object.values(frame.goalScores).reduce((sum, n) => sum + n, 0);

  return (
    <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row gap-4 lg:gap-5 lg:overflow-hidden">
      {/* Left Column (~54%): Interactive 2D/3D Field + Simulation Controls + Setup/Mission Deck */}
      <div className="flex-1 lg:w-[54%] min-w-0 flex flex-col min-h-0">
        <section
          aria-label={isMissions ? t.missions.arenaTitle : t.sandbox.title}
          className="hw-panel rounded-2xl overflow-y-auto overflow-x-hidden hw-scrollbar flex flex-col flex-1 min-h-0"
        >
          {/* Mission Header Bar (Missions Mode Only) */}
          {isMissions && (
            <MissionHeaderBar
              activeMission={activeMission}
              completedMissionIds={completedMissionIds}
              onSelectMission={(id) => {
                selectMission(id);
                triggerCue('click', '#0F766E');
              }}
              onPrevMission={() => {
                selectPrevMission();
                triggerCue('click', '#0F766E');
              }}
              onNextMission={() => {
                selectNextMission();
                triggerCue('click', '#0F766E');
              }}
            />
          )}

          {/* Top Simulation Control Strip */}
          <div className="px-3.5 py-2 bg-[#CFE0DB] border-b border-[#A6C9C1] flex flex-wrap items-center justify-between gap-2">
            {/* Run / Pause / Reset */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleRunOrPause}
                className={`hw-keycap inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold border border-b-[3px] cursor-pointer ${
                  simStatus === 'running'
                    ? 'bg-[#F59E0B] hover:bg-[#D97706] text-white border-[#B45309]'
                    : 'bg-[#16A34A] hover:bg-[#15803D] text-white border-[#166534]'
                }`}
              >
                {simStatus === 'running' ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.sandbox.controls.pause}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {simStatus === 'paused' ? t.sandbox.controls.resume : t.sandbox.controls.run}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="hw-keycap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#F6FAF8] hover:bg-white text-[#132A27] border border-[#B4D0C9] border-b-[3px] border-b-[#97BCB3] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>{t.sandbox.controls.reset}</span>
              </button>

              {/* Speed Multiplier */}
              <div className="inline-flex items-center rounded-xl bg-[#C6DBD5] border border-[#A6C9C1] p-0.5">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSpeedMultiplier(spd)}
                    className={`px-2 py-0.5 rounded-lg font-code text-[11px] font-bold cursor-pointer ${
                      speedMultiplier === spd
                        ? 'bg-[#F6FAF8] text-[#0F766E] shadow-2xs'
                        : 'text-[#3F5B56] hover:text-[#132A27]'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Field Toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={toggleShowTrail}
                aria-pressed={showTrail}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  showTrail
                    ? 'bg-[#E6F7F5] text-[#0F766E] border-[#5EEAD4]'
                    : 'bg-[#F6FAF8] text-[#4E6B66] border-[#B4D0C9]'
                }`}
              >
                <Route className="w-3 h-3" aria-hidden="true" />
                <span>{t.sandbox.controls.trailOn}</span>
              </button>

              {!isMissions && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !gamepadOpen;
                    setGamepadOpen(next);
                    if (!next && simStatus === 'idle') {
                      worldRef.current.stopDrive();
                    }
                    triggerCue('click', '#0F766E');
                  }}
                  aria-pressed={gamepadOpen}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    gamepadOpen
                      ? 'bg-[#0F766E] text-white border-[#0B5B55]'
                      : 'bg-[#F6FAF8] hover:bg-white text-[#4E6B66] border-[#B4D0C9]'
                  }`}
                >
                  <Gamepad2 className="w-3 h-3" aria-hidden="true" />
                  <span>{t.sandbox.controls.gamepad}</span>
                </button>
              )}

              {!isMissions && activeLayout.elements.length > 0 && simStatus === 'idle' && (
                <button
                  type="button"
                  onClick={clearElements}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#FCA5A5] cursor-pointer"
                >
                  <Eraser className="w-3 h-3" aria-hidden="true" />
                  <span>{t.sandbox.controls.clearField}</span>
                </button>
              )}
            </div>
          </div>

          {/* 3D FTCSim-Style Competition Field Viewport (with 2D Canvas fallback) */}
          <div className="relative flex-1 min-h-[360px] flex flex-col">
            <ArenaViewport3D
              world={worldRef.current}
              robotConfig={robotConfig}
              simStatus={simStatus}
              robotSnapshot={frame.robotSnapshot}
              sensorReadings={frame.sensorReadings}
              objects={frame.objects}
              projectiles={frame.projectiles}
              ghostTrail={frame.ghostTrail}
              goalScores={frame.goalScores}
              animTimeSec={animTimeSec}
              layoutOverride={isMissions ? activeLayout : undefined}
              readOnly={isMissions}
            />

            {isMissions && missionBannerVisible && (
              <MissionCompleteBanner
                mission={activeMission}
                completedCount={completedMissionIds.length}
                elapsedTimeSec={frame.telemetry.elapsedTime}
                onReplay={handleReset}
                onNextMission={() => {
                  selectNextMission();
                  triggerCue('click', '#0F766E');
                }}
              />
            )}
          </div>

          {/* Live Sensor & Mechanism Telemetry */}
          <TelemetryStrip
            robotConfig={robotConfig}
            stats={robotStats}
            snapshot={frame.robotSnapshot}
            sensors={frame.sensorReadings}
            telemetry={frame.telemetry}
            totalScored={totalScored}
          />

          {/* Interactive Virtual & Hardware Gamepad Bar (Sandbox only) */}
          {!isMissions && gamepadOpen && (
            <GamepadPanel
              robotConfig={robotConfig}
              activeKeys={activeGamepadKeys}
              hwGamepadConnected={hwGamepadConnected}
              onKeyChange={handleVirtualKeyChange}
              onActionPulse={handleManualActionPulse}
            />
          )}

          {/* Bottom Deck: Mission Objectives & Parts OR Sandbox Field Setup Toolkit */}
          {isMissions ? (
            <MissionBriefDeck
              mission={activeMission}
              evaluation={missionEval}
              robotConfig={robotConfig}
              hardwareReadiness={hardwareReadiness}
              onOpenCad={handleOpenCad}
            />
          ) : (
            <FieldToolkitBar disabled={simStatus !== 'idle'} />
          )}
        </section>
      </div>

      {/* Right Column (~46%): Flagship Python Coding Workspace & Dynamic Hardware-Grouped Command Helper */}
      <div className="w-full lg:w-[46%] lg:min-w-[440px] lg:max-w-[600px] shrink-0 flex flex-col min-h-[540px] lg:min-h-0">
        <CodingWorkspace
          robotConfig={robotConfig}
          activeLine={activeLine}
          runtimeError={runtimeError}
          variables={variables}
          onRunShortcut={handleRunOrPause}
          codeOverride={isMissions ? activeCode : undefined}
          onCodeChange={
            isMissions ? (next) => setMissionCode(activeMission.id, next) : undefined
          }
          onLoadStarter={
            isMissions ? () => loadStarterCode(activeMission.id, locale) : undefined
          }
          starterTitleOverride={isMissions ? t.missions.starterTitle : undefined}
          editorResetKey={isMissions ? activeMission.id : 'sandbox'}
        />
      </div>
    </div>
  );
}
