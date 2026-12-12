import type {
  RobotConfig,
  RobotSnapshot,
  RobotStats,
  SensorReadingsSnapshot,
  Telemetry,
} from '../engine';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';

export interface TelemetryStripProps {
  readonly robotConfig: RobotConfig;
  readonly stats: RobotStats;
  readonly snapshot: RobotSnapshot;
  readonly sensors: SensorReadingsSnapshot;
  readonly telemetry: Telemetry;
  readonly totalScored: number;
}

export function TelemetryStrip({
  robotConfig,
  stats,
  snapshot,
  sensors,
  telemetry,
  totalScored,
}: TelemetryStripProps) {
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);

  return (
    <div className="bg-[#E8F1EE] border-t border-[#A6C9C1] px-3 py-1.5 flex flex-wrap items-center gap-1.5">
      {/* Elapsed Time */}
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6FAF8] border border-[#B4D0C9] font-code text-[11px] font-semibold text-[#132A27] tabular-nums">
        <span className="text-[#4E6B66]">{t.sandbox.telemetry.time}</span>
        <span>{telemetry.elapsedTime.toFixed(1)}s</span>
      </span>

      {/* Mounted Sensors */}
      {robotConfig.sensors.distance && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#C4B5FD] font-code text-[11px] font-semibold text-[#5B21B6] tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
          <span>{t.sandbox.telemetry.dist}:</span>
          <span>{Math.round(sensors.distanceCm)}cm</span>
        </span>
      )}

      {robotConfig.sensors.color && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#C4B5FD] font-code text-[11px] font-semibold text-[#5B21B6]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
          <span>{t.sandbox.telemetry.color}:</span>
          <span>{sensors.color}</span>
        </span>
      )}

      {robotConfig.sensors.lineFollower && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#C4B5FD] font-code text-[11px] font-semibold text-[#5B21B6] tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
          <span>{t.sandbox.telemetry.line}:</span>
          <span>
            {sensors.lineOnLine ? 'ON' : 'OFF'} ({sensors.lineOffset.toFixed(2)})
          </span>
        </span>
      )}

      {robotConfig.sensors.gps && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#C4B5FD] font-code text-[11px] font-semibold text-[#5B21B6] tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
          <span>GPS:</span>
          <span>
            {Math.round(sensors.gpsXCm)},{Math.round(sensors.gpsYCm)} ({Math.round(sensors.gpsAngleDeg)}°)
          </span>
        </span>
      )}

      {/* Active Manipulator Telemetry */}
      {robotConfig.frontTool === 'roller_intake' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] border border-[#FDBA74] font-code text-[11px] font-semibold text-[#C2410C] tabular-nums">
          <span>{t.sandbox.telemetry.cargo}:</span>
          <span>
            {snapshot.intakeCount}/{stats.cargoCapacity}
          </span>
        </span>
      )}

      {(robotConfig.frontTool === 'servo_claw' || robotConfig.frontTool === 'magnetic_picker') && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] border border-[#FDBA74] font-code text-[11px] font-semibold text-[#C2410C]">
          <span>{t.sandbox.telemetry.holding}:</span>
          <span>{snapshot.heldObjectId ? 'YES' : 'NO'}</span>
        </span>
      )}

      {robotConfig.topTool === 'linear_slide_lift' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] border border-[#FDBA74] font-code text-[11px] font-semibold text-[#C2410C] tabular-nums">
          <span>{t.sandbox.telemetry.lift}:</span>
          <span>
            L{snapshot.liftLevel} ({snapshot.liftHeightCm}cm)
          </span>
        </span>
      )}

      {robotConfig.topTool === 'catapult_launcher' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] border border-[#FDBA74] font-code text-[11px] font-semibold text-[#C2410C]">
          <span>{t.sandbox.telemetry.catapult}:</span>
          <span>{snapshot.catapultReady ? t.sandbox.telemetry.ready : t.sandbox.telemetry.reloading}</span>
        </span>
      )}

      {totalScored > 0 && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DCFCE7] border border-[#86EFAC] font-code text-[11px] font-bold text-[#166534] tabular-nums">
          <span>{t.sandbox.telemetry.scored}:</span>
          <span>{totalScored}</span>
        </span>
      )}
    </div>
  );
}
