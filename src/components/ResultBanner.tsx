import type { SolveResult } from '../engine/timerEngine';

export interface ResultBannerProps {
  lastSolve: SolveResult;
  onNextSolve: () => void;
}

/**
 * Displays the solved scramble underneath the stopped timer spotlight along with
 * an explicit button to advance to the next solve.
 */
export function ResultBanner({ lastSolve, onNextSolve }: ResultBannerProps) {
  return (
    <div
      data-testid="result-banner"
      className="mt-2 flex w-full max-w-[400px] flex-col items-center rounded-[18px] border-[1.5px] border-[#7DD3FC] bg-white px-3.5 py-2.5 text-center shadow-[0_10px_28px_rgba(14,165,233,0.1)] sm:mt-3.5 sm:px-5 sm:py-3.5"
    >
      <span className="text-[10px] font-bold tracking-[0.15em] text-[#0284C7] uppercase">
        Scramble vừa giải
      </span>

      <p
        data-testid="solved-scramble"
        className="mt-1 font-mono text-xs leading-snug font-semibold tracking-wide text-[#1E293B] select-text sm:mt-1.5 sm:text-[13px]"
      >
        {lastSolve.scramble || '—'}
      </p>

      <div className="mt-2 flex flex-col items-center gap-1.5 sm:mt-2.5">
        <button
          type="button"
          onClick={onNextSolve}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#0EA5E9] px-5 py-1.5 text-xs font-bold text-white shadow-[0_6px_16px_rgba(14,165,233,0.25)] transition hover:bg-[#0284C7] active:scale-[0.98] sm:px-5 sm:py-2 sm:text-[13px]"
        >
          Lượt tiếp theo
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </button>
        <span className="text-[10px] text-[#64748B] sm:text-[11px]">
          Hoặc nhấc cả 2 tay ra rồi đặt lại để giải lượt mới
        </span>
      </div>
    </div>
  );
}
