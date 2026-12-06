import type { TimerPhase } from '../engine/timerEngine';
import type { HandPadPointerHandlers } from '../hooks/useStackmatTimer';

export interface HandPadProps {
  side: 'left' | 'right';
  active: boolean;
  phase: TimerPhase;
  handlers: HandPadPointerHandlers;
}

export function HandSilhouette({ mirrored, className }: { mirrored: boolean; className: string }) {
  return (
    <svg
      viewBox="0 0 96 112"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g transform={mirrored ? 'translate(96 0) scale(-1 1)' : undefined}>
        <path
          d="M30 56V26a5 5 0 0 1 10 0v22m0-29a5 5 0 0 1 10 0v29m0-25a5 5 0 0 1 10 0v28m0-17a5 5 0 0 1 10 0v32c0 18-12 31-28 31-12 0-22-7-27-18l-8-17a5.5 5.5 0 0 1 9.5-5.5L27 62V56Z"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="currentColor"
          fillOpacity="0.14"
        />
      </g>
    </svg>
  );
}

function getPadVisualState(phase: TimerPhase, active: boolean) {
  if (phase === 'READY') {
    return {
      container:
        'border-[#22C55E] bg-[#F0FDF4] shadow-[0_0_0_4px_rgba(34,197,94,0.14)]',
      icon: 'text-[#16A34A] scale-[1.03]',
      ring: 'border-[#22C55E]/40 bg-[#DCFCE7]',
    };
  }

  if (phase === 'HOLDING') {
    return {
      container:
        'border-[#FBBF24] bg-[#FFFBEB] shadow-[0_0_0_4px_rgba(245,158,11,0.12)]',
      icon: 'text-[#D97706] scale-[1.02]',
      ring: 'border-[#F59E0B]/35 bg-[#FEF3C7]',
    };
  }

  if (phase === 'RUNNING') {
    return {
      container: 'border-[#EDE6DA] bg-white opacity-35 shadow-none',
      icon: 'text-[#94A3B8]/50',
      ring: 'border-[#EDE6DA] bg-[#FAF6F0]/60',
    };
  }

  if (active) {
    return {
      container:
        'border-[#38BDF8] bg-[#F0F9FF] shadow-[0_0_0_4px_rgba(14,165,233,0.12)]',
      icon: 'text-[#0284C7] scale-[1.02]',
      ring: 'border-[#7DD3FC] bg-[#E0F2FE]',
    };
  }

  return {
    container:
      'border-[#E5DDD0] bg-white shadow-[0_4px_16px_rgba(30,41,59,0.04)]',
    icon: 'text-[#94A3B8]',
    ring: 'border-[#EDE6DA] bg-[#FAF6F0]',
  };
}

/**
 * Symmetric Stackmat touch/keyboard pad for the left or right hand.
 */
export function HandPad({ side, active, phase, handlers }: HandPadProps) {
  const isRight = side === 'right';
  const visual = getPadVisualState(phase, active);
  const keyHint = isRight ? 'J / Shift' : 'F / Shift';
  const ariaLabel = isRight ? 'Vùng đặt tay phải' : 'Vùng đặt tay trái';

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      data-testid={`hand-pad-${side}`}
      data-active={active}
      onContextMenu={(event) => event.preventDefault()}
      {...handlers}
      className={`stackmat-touch-lock relative flex h-full min-w-[30%] w-[31%] flex-col items-center justify-center overflow-hidden rounded-3xl border-2 transition-all duration-150 ${visual.container}`}
    >
      <div
        className={`pointer-events-none flex h-24 w-24 items-center justify-center rounded-full border transition-all duration-150 sm:h-32 sm:w-32 md:h-40 md:w-40 ${visual.ring}`}
      >
        <HandSilhouette
          mirrored={!isRight}
          className={`h-14 w-14 transition-all duration-150 sm:h-20 sm:w-20 md:h-24 md:w-24 ${visual.icon}`}
        />
      </div>

      <div
        className={`pointer-events-none mt-2 flex flex-col items-center gap-1 transition-opacity duration-200 sm:mt-3 ${
          phase === 'RUNNING' ? 'opacity-25' : 'opacity-100'
        }`}
      >
        <span className="text-[10px] font-bold tracking-[0.16em] text-[#64748B] uppercase sm:text-[11px]">
          {isRight ? 'Tay phải' : 'Tay trái'}
        </span>
        <kbd className="rounded-md border border-[#E5DDD0] bg-[#FAF6F0] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#64748B] sm:text-[11px]">
          {keyHint}
        </kbd>
      </div>
    </div>
  );
}
