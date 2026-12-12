import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
} from 'lucide-react';
import type { RobotConfig } from '../engine';
import { getTranslations } from '../i18n';
import { useStudioStore } from '../store/studioStore';

export interface GamepadPanelProps {
  readonly robotConfig: RobotConfig;
  readonly activeKeys: ReadonlySet<string>;
  readonly hwGamepadConnected: boolean;
  readonly onKeyChange: (key: string, pressed: boolean) => void;
  readonly onActionPulse: (action: 'primary' | 'secondary' | 'liftUp' | 'liftDown') => void;
}

function DpadHoldButton({
  label,
  keyCode,
  altKeyCode,
  activeKeys,
  onKeyChange,
  children,
  className = '',
}: {
  label: string;
  keyCode: string;
  altKeyCode?: string;
  activeKeys: ReadonlySet<string>;
  onKeyChange: (key: string, pressed: boolean) => void;
  children: React.ReactNode;
  className?: string;
}) {
  const isPressed =
    activeKeys.has(keyCode) || (altKeyCode ? activeKeys.has(altKeyCode) : false);

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isPressed}
      onPointerDown={(e) => {
        e.preventDefault();
        onKeyChange(keyCode, true);
      }}
      onPointerUp={() => onKeyChange(keyCode, false)}
      onPointerLeave={() => onKeyChange(keyCode, false)}
      onPointerCancel={() => onKeyChange(keyCode, false)}
      className={`hw-keycap select-none touch-none inline-flex items-center justify-center rounded-lg border border-b-[3px] font-code text-xs font-bold transition-colors cursor-pointer ${
        isPressed
          ? 'bg-[#0F766E] text-white border-[#0B5B55] translate-y-[1px]'
          : 'bg-[#F6FAF8] hover:bg-white text-[#132A27] border-[#B4D0C9] border-b-[#97BCB3]'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function GamepadPanel({
  robotConfig,
  activeKeys,
  hwGamepadConnected,
  onKeyChange,
  onActionPulse,
}: GamepadPanelProps) {
  const locale = useStudioStore((s) => s.locale);
  const t = getTranslations(locale);
  const gp = t.sandbox.gamepad;
  const isMecanum = robotConfig.drivetrain === 'mecanum';

  const primaryLabel =
    robotConfig.frontTool === 'servo_claw'
      ? gp.grab
      : robotConfig.frontTool === 'roller_intake'
        ? gp.intake
        : robotConfig.frontTool === 'magnetic_picker'
          ? gp.magnet
          : gp.primary;

  const secondaryLabel =
    robotConfig.frontTool === 'roller_intake'
      ? gp.reverse
      : robotConfig.frontTool === 'magnetic_picker'
        ? gp.rod
        : robotConfig.frontTool === 'servo_claw'
          ? gp.release
          : gp.secondary;

  const spaceActive = activeKeys.has('SPACE');
  const rActive = activeKeys.has('R');
  const qActive = activeKeys.has('Q') || activeKeys.has('LIFT_DOWN');
  const eActive = activeKeys.has('E') || activeKeys.has('LIFT_UP');

  const triggerAction = (
    teleopKey: string,
    action: 'primary' | 'secondary' | 'liftUp' | 'liftDown',
    pressed: boolean
  ) => {
    const highlightKey =
      action === 'liftUp' || action === 'liftDown'
        ? action === 'liftUp'
          ? 'LIFT_UP'
          : 'LIFT_DOWN'
        : teleopKey;

    if (pressed) {
      onActionPulse(action);
      onKeyChange(highlightKey, true);
    } else {
      onKeyChange(highlightKey, false);
    }
  };

  return (
    <div
      aria-label={t.sandbox.controls.gamepad}
      className="bg-[#DFECE8] border-t border-[#A6C9C1] px-3 py-2 flex flex-wrap items-center justify-between gap-2.5"
    >
      {/* Left Cluster: D-Pad + Optional Mecanum Strafe */}
      <div className="flex items-center gap-2">
        <div className="grid grid-cols-3 gap-1">
          {isMecanum ? (
            <DpadHoldButton
              label={`${gp.strafe} Left (Q)`}
              keyCode="Q"
              activeKeys={activeKeys}
              onKeyChange={onKeyChange}
              className="w-8 h-7 text-[10px]"
            >
              ↙Q
            </DpadHoldButton>
          ) : (
            <div className="w-8 h-7" aria-hidden="true" />
          )}
          <DpadHoldButton
            label={`${gp.drive} Forward (W)`}
            keyCode="W"
            altKeyCode="UP"
            activeKeys={activeKeys}
            onKeyChange={onKeyChange}
            className="w-8 h-7"
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          </DpadHoldButton>
          {isMecanum ? (
            <DpadHoldButton
              label={`${gp.strafe} Right (E)`}
              keyCode="E"
              activeKeys={activeKeys}
              onKeyChange={onKeyChange}
              className="w-8 h-7 text-[10px]"
            >
              E↘
            </DpadHoldButton>
          ) : (
            <div className="w-8 h-7" aria-hidden="true" />
          )}

          <DpadHoldButton
            label={`${gp.drive} Left (A)`}
            keyCode="A"
            altKeyCode="LEFT"
            activeKeys={activeKeys}
            onKeyChange={onKeyChange}
            className="w-8 h-7"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </DpadHoldButton>
          <DpadHoldButton
            label={`${gp.drive} Back (S)`}
            keyCode="S"
            altKeyCode="DOWN"
            activeKeys={activeKeys}
            onKeyChange={onKeyChange}
            className="w-8 h-7"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </DpadHoldButton>
          <DpadHoldButton
            label={`${gp.drive} Right (D)`}
            keyCode="D"
            altKeyCode="RIGHT"
            activeKeys={activeKeys}
            onKeyChange={onKeyChange}
            className="w-8 h-7"
          >
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </DpadHoldButton>
        </div>

        <div className="hidden sm:flex flex-col text-[10px] font-semibold text-[#3F5B56] leading-tight">
          <span className="font-code font-bold text-[#132A27]">WASD / Arrows</span>
          {isMecanum && <span className="font-code text-[#0F766E]">Q / E {gp.strafe}</span>}
        </div>
      </div>

      {/* Center Status Pill */}
      <div className="flex flex-col items-center gap-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F6FAF8] border border-[#B4D0C9] text-[11px] font-bold text-[#0F766E]">
          <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{gp.directMode}</span>
        </div>
        {hwGamepadConnected && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] border border-[#86EFAC] font-code text-[10px] font-bold text-[#166534]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
            <span>{gp.usbConnected}</span>
          </span>
        )}
      </div>

      {/* Right Cluster: Hardware-Adaptive Tool Action Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {robotConfig.frontTool !== 'none' && robotConfig.frontTool !== 'pusher_plow' && (
          <>
            <button
              type="button"
              aria-pressed={spaceActive}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerAction('SPACE', 'primary', true);
              }}
              onPointerUp={() => triggerAction('SPACE', 'primary', false)}
              onPointerLeave={() => triggerAction('SPACE', 'primary', false)}
              onPointerCancel={() => triggerAction('SPACE', 'primary', false)}
              className={`hw-keycap select-none touch-none px-2.5 py-1.5 rounded-xl border border-b-[3px] text-[11px] font-bold cursor-pointer transition-colors ${
                spaceActive
                  ? 'bg-[#0F766E] text-white border-[#0B5B55]'
                  : 'bg-[#F6FAF8] hover:bg-white text-[#132A27] border-[#B4D0C9] border-b-[#97BCB3]'
              }`}
            >
              {primaryLabel} <span className="font-code text-[10px] opacity-75">(Space)</span>
            </button>

            {!(
              robotConfig.frontTool === 'roller_intake' &&
              robotConfig.topTool === 'catapult_launcher'
            ) && (
              <button
                type="button"
                aria-pressed={rActive}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerAction('R', 'secondary', true);
                }}
                onPointerUp={() => triggerAction('R', 'secondary', false)}
                onPointerLeave={() => triggerAction('R', 'secondary', false)}
                onPointerCancel={() => triggerAction('R', 'secondary', false)}
                className={`hw-keycap select-none touch-none px-2 py-1.5 rounded-xl border border-b-[3px] text-[11px] font-bold cursor-pointer transition-colors ${
                  rActive
                    ? 'bg-[#C2410C] text-white border-[#9A3412]'
                    : 'bg-[#FFF7ED] hover:bg-white text-[#9A3412] border-[#FDBA74] border-b-[#FB923C]'
                }`}
              >
                {secondaryLabel} <span className="font-code text-[10px] opacity-75">(R)</span>
              </button>
            )}
          </>
        )}

        {robotConfig.topTool === 'linear_slide_lift' && (
          <>
            <button
              type="button"
              aria-pressed={eActive}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerAction('E', 'liftUp', true);
              }}
              onPointerUp={() => triggerAction('E', 'liftUp', false)}
              onPointerLeave={() => triggerAction('E', 'liftUp', false)}
              onPointerCancel={() => triggerAction('E', 'liftUp', false)}
              className={`hw-keycap select-none touch-none px-2 py-1.5 rounded-xl border border-b-[3px] text-[11px] font-bold cursor-pointer transition-colors ${
                eActive
                  ? 'bg-[#2563EB] text-white border-[#1E40AF]'
                  : 'bg-[#EFF6FF] hover:bg-white text-[#1E40AF] border-[#BFDBFE] border-b-[#93C5FD]'
              }`}
            >
              {gp.liftUp}
            </button>
            <button
              type="button"
              aria-pressed={qActive}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerAction('Q', 'liftDown', true);
              }}
              onPointerUp={() => triggerAction('Q', 'liftDown', false)}
              onPointerLeave={() => triggerAction('Q', 'liftDown', false)}
              onPointerCancel={() => triggerAction('Q', 'liftDown', false)}
              className={`hw-keycap select-none touch-none px-2 py-1.5 rounded-xl border border-b-[3px] text-[11px] font-bold cursor-pointer transition-colors ${
                qActive
                  ? 'bg-[#2563EB] text-white border-[#1E40AF]'
                  : 'bg-[#EFF6FF] hover:bg-white text-[#1E40AF] border-[#BFDBFE] border-b-[#93C5FD]'
              }`}
            >
              {gp.liftDown}
            </button>
          </>
        )}

        {robotConfig.topTool === 'catapult_launcher' && (
          <button
            type="button"
            aria-pressed={eActive}
            onPointerDown={(e) => {
              e.preventDefault();
              triggerAction('E', 'liftUp', true);
            }}
            onPointerUp={() => triggerAction('E', 'liftUp', false)}
            onPointerLeave={() => triggerAction('E', 'liftUp', false)}
            onPointerCancel={() => triggerAction('E', 'liftUp', false)}
            className={`hw-keycap select-none touch-none px-2.5 py-1.5 rounded-xl border border-b-[3px] text-[11px] font-bold cursor-pointer transition-colors ${
              eActive
                ? 'bg-[#B45309] text-white border-[#92400E]'
                : 'bg-[#FEF3C7] hover:bg-white text-[#92400E] border-[#FCD34D] border-b-[#F59E0B]'
            }`}
          >
            {gp.launch}
          </button>
        )}
      </div>
    </div>
  );
}
