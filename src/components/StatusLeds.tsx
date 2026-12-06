import type { CSSProperties } from 'react';
import type { TimerPhase } from '../engine/timerEngine';

export interface StatusLedsProps {
  phase: TimerPhase;
  holdProgress: number;
}

type LedColorMode = 'off' | 'amber' | 'green';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function getLedLensStyle(mode: LedColorMode, intensity: number): CSSProperties {
  if (mode === 'off' || intensity <= 0.01) {
    return {
      background: '#F3ECE1',
      borderColor: '#E5DDD0',
      boxShadow: 'inset 0 2px 4px rgba(30, 41, 59, 0.1)',
    };
  }

  if (mode === 'green') {
    return {
      background: 'radial-gradient(circle at 35% 35%, #DCFCE7 0%, #22C55E 60%, #16A34A 100%)',
      borderColor: '#22C55E',
      boxShadow: '0 0 18px rgba(34, 197, 94, 0.6)',
    };
  }

  const level = clamp01(intensity);
  const glowRadius = (8 + level * 10).toFixed(1);
  const glowAlpha = (0.25 + level * 0.35).toFixed(3);

  return {
    background: `radial-gradient(circle at 35% 35%, #FEF08A 0%, rgba(245, 158, 11, ${(0.45 + level * 0.55).toFixed(3)}) 60%, #D97706 100%)`,
    borderColor: '#F59E0B',
    boxShadow: `0 0 ${glowRadius}px rgba(245, 158, 11, ${glowAlpha})`,
  };
}

function LedDot({
  label,
  mode,
  intensity,
  testId,
}: {
  label: string;
  mode: LedColorMode;
  intensity: number;
  testId: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid={testId}
      data-mode={mode}
      data-intensity={intensity.toFixed(2)}
      className="h-5 w-5 rounded-full border-2 transition-[box-shadow,background,border-color] duration-75 sm:h-6 sm:w-6"
      style={getLedLensStyle(mode, intensity)}
    />
  );
}

/**
 * Dual Stackmat LED indicators that ramp left-to-right amber during HOLDING
 * and glow green when READY.
 */
export function StatusLeds({ phase, holdProgress }: StatusLedsProps) {
  const isReady = phase === 'READY' || (phase === 'HOLDING' && holdProgress >= 1);

  let leftMode: LedColorMode = 'off';
  let rightMode: LedColorMode = 'off';
  let leftIntensity = 0;
  let rightIntensity = 0;

  if (isReady) {
    leftMode = 'green';
    rightMode = 'green';
    leftIntensity = 1;
    rightIntensity = 1;
  } else if (phase === 'HOLDING') {
    leftIntensity = clamp01(holdProgress / 0.5);
    rightIntensity = clamp01((holdProgress - 0.5) / 0.5);
    leftMode = leftIntensity > 0 ? 'amber' : 'off';
    rightMode = rightIntensity > 0 ? 'amber' : 'off';
  }

  return (
    <div
      data-testid="status-leds"
      data-phase={phase}
      className={`flex items-center justify-center gap-4 transition-opacity duration-200 sm:gap-5 ${
        phase === 'RUNNING' ? 'opacity-25' : 'opacity-100'
      }`}
    >
      <LedDot
        label="Đèn LED trái"
        mode={leftMode}
        intensity={leftIntensity}
        testId="status-led-left"
      />
      <LedDot
        label="Đèn LED phải"
        mode={rightMode}
        intensity={rightIntensity}
        testId="status-led-right"
      />
    </div>
  );
}
