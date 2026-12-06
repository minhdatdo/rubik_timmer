import type { SolveResult } from '../engine/timerEngine';

export type SolveSaveStatus = 'idle' | 'saving' | 'saved' | 'guest' | 'error';

export interface ResultBannerProps {
  lastSolve: SolveResult;
  onNextSolve: () => void;
  title?: string;
  nextButtonLabel?: string;
  saveStatus?: SolveSaveStatus;
}

function getSaveStatusBadge(status: SolveSaveStatus): { text: string; className: string } | null {
  switch (status) {
    case 'saving':
      return {
        text: 'Đang lưu vào Thành tích...',
        className: 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1]',
      };
    case 'saved':
      return {
        text: 'Đã lưu lên Thành tích',
        className: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
      };
    case 'guest':
      return {
        text: 'Chế độ khách — không lưu',
        className: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
      };
    case 'error':
      return {
        text: 'Lưu thất bại',
        className: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
      };
    case 'idle':
      return null;
  }
}

/**
 * Displays the solved scramble underneath the stopped timer spotlight along with
 * save status and an explicit button to advance to the next solve.
 */
export function ResultBanner({
  lastSolve,
  onNextSolve,
  title = 'Scramble vừa giải',
  nextButtonLabel = 'Lượt tiếp theo',
  saveStatus = 'idle',
}: ResultBannerProps) {
  const badge = getSaveStatusBadge(saveStatus);

  return (
    <div
      data-testid="result-banner"
      className="mt-2 flex w-full max-w-[420px] flex-col items-center rounded-[18px] border-[1.5px] border-[#7DD3FC] bg-white px-3.5 py-2.5 text-center shadow-[0_10px_28px_rgba(14,165,233,0.1)] sm:mt-3.5 sm:px-5 sm:py-3.5"
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-[10px] font-bold tracking-[0.15em] text-[#0284C7] uppercase">
          {title}
        </span>
        {badge && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
          >
            {badge.text}
          </span>
        )}
      </div>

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
          {nextButtonLabel}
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
