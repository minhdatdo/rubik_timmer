import type { RefCallback } from 'react';
import { AO5_SIZE, type Ao5ContestResult, type StoredSolve } from '../engine/achievements';
import { formatTimerMs, type TimerPhase, type TimerState } from '../engine/timerEngine';
import type { HandPadPointerHandlers, TouchDebugInfo } from '../hooks/useStackmatTimer';
import { HandPad } from './HandPad';
import { ResultBanner, type SolveSaveStatus } from './ResultBanner';
import { ScramblePreview } from './ScramblePreview';
import { StatusLeds } from './StatusLeds';

export interface Ao5ContestScreenProps {
  touchContainerRef: RefCallback<HTMLDivElement>;
  timerState: TimerState;
  scramble: string;
  isScrambleLoading: boolean;
  isMuted: boolean;
  touchHint?: string | null;
  touchDebug?: TouchDebugInfo | null;
  contestSolves: StoredSolve[];
  contestResult: Ao5ContestResult | null;
  saveStatus: SolveSaveStatus;
  leftPadHandlers: HandPadPointerHandlers;
  rightPadHandlers: HandPadPointerHandlers;
  onNextSolve: () => void;
  onRefreshScramble: () => void;
  onRestartContest: () => void;
  onToggleMute: () => void;
  onBackHome: () => void;
  onOpenAchievements: () => void;
}

function getPhaseBadge(phase: TimerPhase, currentRound: number): { text: string; className: string } {
  switch (phase) {
    case 'IDLE':
      return {
        text: `Lượt ${currentRound}/${AO5_SIZE} • Đặt 2 tay để chuẩn bị`,
        className: 'text-[#0284C7]',
      };
    case 'HOLDING':
      return { text: 'Giữ yên 2 tay...', className: 'text-[#D97706]' };
    case 'READY':
      return { text: 'Sẵn sàng, thả 2 tay!', className: 'text-[#16A34A]' };
    case 'RUNNING':
      return { text: `Đang giải lượt ${currentRound}/${AO5_SIZE}`, className: 'text-[#94A3B8] opacity-40' };
    case 'STOPPED':
      return { text: `Hoàn thành lượt ${currentRound}/${AO5_SIZE}`, className: 'text-[#0284C7]' };
  }
}

function getClockClassName(phase: TimerPhase): string {
  switch (phase) {
    case 'HOLDING':
      return 'text-[#D97706]';
    case 'READY':
      return 'text-[#16A34A]';
    case 'RUNNING':
      return 'text-[#1E293B]';
    case 'STOPPED':
      return 'scale-105 text-[#0284C7] sm:scale-105';
    case 'IDLE':
      return 'text-[#1E293B]';
  }
}

function getSummarySaveLabel(saveStatus: SolveSaveStatus): { text: string; className: string } {
  switch (saveStatus) {
    case 'saving':
      return {
        text: 'Đang lưu kết quả Ao5 lên đám mây...',
        className: 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1]',
      };
    case 'saved':
      return {
        text: 'Đã lưu vào Thành tích',
        className: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
      };
    case 'error':
      return {
        text: 'Lưu đám mây thất bại',
        className: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
      };
    case 'guest':
    case 'idle':
      return {
        text: 'Chế độ khách — không lưu',
        className: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
      };
  }
}

/**
 * Dedicated 5-solve WCA Ao5 Contest screen sharing the full Stackmat timer controls
 * and presenting an official trimmed-mean breakdown once all 5 solves are completed.
 */
export function Ao5ContestScreen({
  touchContainerRef,
  timerState,
  scramble,
  isScrambleLoading,
  isMuted,
  touchHint,
  touchDebug,
  contestSolves,
  contestResult,
  saveStatus,
  leftPadHandlers,
  rightPadHandlers,
  onNextSolve,
  onRefreshScramble,
  onRestartContest,
  onToggleMute,
  onBackHome,
  onOpenAchievements,
}: Ao5ContestScreenProps) {
  const { phase, leftActive, rightActive, holdProgress, elapsedMs, lastSolve } = timerState;
  const isRunning = phase === 'RUNNING';
  const isStopped = phase === 'STOPPED';
  const currentRound = Math.min(
    AO5_SIZE,
    isStopped && contestSolves.length > 0 ? contestSolves.length : contestSolves.length + 1,
  );
  const phaseBadge = getPhaseBadge(phase, currentRound);

  const controlsOpacityClass = isRunning ? 'opacity-12 pointer-events-none' : 'opacity-100';
  const scrambleBarOpacityClass = isRunning
    ? 'opacity-12 pointer-events-none'
    : isStopped
      ? 'opacity-35'
      : 'opacity-100';

  if (contestResult) {
    const summaryBadge = getSummarySaveLabel(saveStatus);

    return (
      <div
        data-testid="ao5-summary-screen"
        className="stackmat-safe-area stackmat-cream-canvas stackmat-scrollable flex min-h-dvh w-screen flex-col items-center overflow-y-auto px-3 py-4 text-[#1E293B] sm:px-6 sm:py-6"
      >
        <div className="flex w-full max-w-[780px] flex-col gap-4 rounded-[26px] border border-[#E5DDD0] bg-white p-5 shadow-[0_20px_50px_rgba(30,41,59,0.08)] sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-[#0369A1] uppercase">
              Thi đấu Ao5 hoàn tất
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${summaryBadge.className}`}
            >
              {summaryBadge.text}
            </span>
          </div>

          <div className="flex flex-col items-center rounded-[20px] border border-[#E0F2FE] bg-[#F8FCFF] px-4 py-5 text-center">
            <span className="text-xs font-bold tracking-[0.14em] text-[#0284C7] uppercase">
              Kết quả WCA Ao5 (3/5 giữa)
            </span>
            <div
              data-testid="ao5-contest-result"
              className="timer-digits mt-1 font-mono text-4xl font-extrabold tracking-tight text-[#0284C7] sm:text-5xl"
            >
              {formatTimerMs(contestResult.ao5Ms)}
            </div>
            <p className="mt-1.5 text-xs text-[#64748B]">
              Loại lượt nhanh nhất ({formatTimerMs(contestResult.bestMs)}) và chậm nhất (
              {formatTimerMs(contestResult.worstMs)})
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {contestResult.solves.map((solve, index) => {
              const isBest = index === contestResult.bestIndex;
              const isWorst = index === contestResult.worstIndex;
              const isDropped = isBest || isWorst;
              const formatted = formatTimerMs(solve.timeMs);

              return (
                <div
                  key={solve.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                    isDropped
                      ? 'border-[#E5DDD0] bg-[#FAF6F0]/70 text-[#64748B]'
                      : 'border-[#E5DDD0] bg-white text-[#1E293B]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F1F5F9] text-xs font-bold text-[#475569]">
                      {index + 1}
                    </span>
                    <span className="timer-digits font-mono text-base font-extrabold">
                      {isDropped ? `(${formatted})` : formatted}
                    </span>
                    {isBest && (
                      <span className="rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-bold text-[#15803D] uppercase">
                        Nhanh nhất
                      </span>
                    )}
                    {isWorst && (
                      <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C] uppercase">
                        Chậm nhất
                      </span>
                    )}
                  </div>
                  <p className="min-w-0 flex-1 text-right font-mono text-[11px] font-medium text-[#475569] select-text sm:text-xs">
                    {solve.scramble}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5 sm:justify-end">
            <button
              type="button"
              onClick={onBackHome}
              className="cursor-pointer rounded-[12px] border border-[#E5DDD0] bg-white px-4 py-2.5 text-xs font-bold text-[#334155] transition hover:border-[#CBD5E1] hover:bg-[#FAF6F0] sm:text-sm"
            >
              Trang chủ
            </button>
            <button
              type="button"
              onClick={onOpenAchievements}
              className="cursor-pointer rounded-[12px] border border-[#7DD3FC] bg-[#F0F9FF] px-4 py-2.5 text-xs font-bold text-[#0369A1] transition hover:border-[#38BDF8] hover:bg-[#E0F2FE] sm:text-sm"
            >
              Xem Thành tích
            </button>
            <button
              type="button"
              onClick={onRestartContest}
              data-testid="ao5-restart-button"
              className="cursor-pointer rounded-[12px] bg-[#0EA5E9] px-5 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(14,165,233,0.25)] transition hover:bg-[#0284C7] sm:text-sm"
            >
              Thi lại Ao5
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={touchContainerRef}
      data-testid="ao5-contest-screen"
      data-phase={phase}
      onContextMenu={(event) => event.preventDefault()}
      className="stackmat-safe-area stackmat-touch-lock stackmat-cream-canvas flex h-dvh w-screen flex-col gap-1.5 overflow-hidden text-[#1E293B] [@media(min-height:540px)]:gap-2"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 sm:gap-3">
        <div
          className={`flex shrink-0 items-center gap-1.5 transition-opacity duration-200 sm:gap-2 ${controlsOpacityClass}`}
        >
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[11px] border border-[#E5DDD0] bg-white px-2.5 text-xs font-semibold text-[#334155] shadow-[0_1px_2px_rgba(30,41,59,0.04)] transition hover:border-[#7DD3FC] hover:text-[#0284C7] sm:h-9 sm:px-3"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
            </svg>
            <span className="hidden sm:inline">Trang chủ</span>
          </button>

          <button
            type="button"
            onClick={onOpenAchievements}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[11px] border border-[#E5DDD0] bg-white px-2.5 text-xs font-semibold text-[#334155] shadow-[0_1px_2px_rgba(30,41,59,0.04)] transition hover:border-[#7DD3FC] hover:text-[#0284C7] sm:h-9 sm:px-3"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
            <span className="hidden md:inline">Thành tích</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={isMuted}
            aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[11px] border px-2.5 text-xs font-semibold shadow-[0_1px_2px_rgba(30,41,59,0.04)] transition sm:h-9 sm:px-3 ${
              isMuted
                ? 'border-[#E5DDD0] bg-white text-[#64748B] hover:border-[#CBD5E1] hover:text-[#334155]'
                : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1] hover:border-[#38BDF8]'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {isMuted ? (
                <path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6" />
              ) : (
                <path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
              )}
            </svg>
          </button>
        </div>

        <div
          data-testid="scramble-bar"
          className={`flex min-h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E5DDD0] bg-white px-3 py-1 shadow-[0_1px_3px_rgba(30,41,59,0.04)] transition-opacity duration-200 sm:min-h-9 sm:px-4 ${scrambleBarOpacityClass}`}
        >
          {isScrambleLoading && (
            <span
              aria-label="Đang tạo Scramble"
              className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-[#0EA5E9]/30 border-t-[#0EA5E9]"
            />
          )}
          <p
            data-testid="current-scramble"
            className="text-center font-mono text-[11px] leading-tight font-semibold tracking-wide text-[#1E293B] sm:text-sm md:text-[14px]"
            title={scramble}
          >
            {scramble || 'Đang tải Scramble 3x3...'}
          </p>
        </div>

        <div
          className={`flex shrink-0 items-center gap-1.5 transition-opacity duration-200 ${controlsOpacityClass}`}
        >
          <button
            type="button"
            onClick={onRestartContest}
            disabled={isRunning}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[11px] border border-[#E5DDD0] bg-white px-2.5 text-xs font-semibold text-[#334155] shadow-[0_1px_2px_rgba(30,41,59,0.04)] transition hover:border-[#FBBF24] hover:text-[#B45309] disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:px-3"
          >
            Làm lại Ao5
          </button>

          <button
            type="button"
            onClick={onRefreshScramble}
            disabled={isRunning || isStopped || isScrambleLoading}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[11px] border border-[#E5DDD0] bg-white px-2.5 text-xs font-semibold text-[#334155] shadow-[0_1px_2px_rgba(30,41,59,0.04)] transition hover:border-[#7DD3FC] hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:px-3"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
            </svg>
            <span className="hidden sm:inline">Đổi xáo</span>
          </button>
        </div>
      </header>

      <div
        data-testid="ao5-progress-strip"
        className={`mx-auto flex w-full max-w-[640px] shrink-0 items-center justify-center gap-1.5 transition-opacity duration-200 sm:gap-2 ${controlsOpacityClass}`}
      >
        {Array.from({ length: AO5_SIZE }, (_, idx) => {
          const solved = contestSolves[idx];
          const isCurrent = !isStopped && idx === contestSolves.length;
          return (
            <div
              key={idx}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition sm:py-1.5 sm:text-xs ${
                solved
                  ? 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
                  : isCurrent
                    ? 'border-[#0EA5E9] bg-white text-[#0284C7] shadow-[0_2px_8px_rgba(14,165,233,0.12)]'
                    : 'border-[#E5DDD0] bg-white/70 text-[#94A3B8]'
              }`}
            >
              <span className="shrink-0 text-[10px] font-bold uppercase">#{idx + 1}</span>
              <span className="timer-digits truncate font-mono font-bold">
                {solved ? formatTimerMs(solved.timeMs) : isCurrent ? 'Đang thi' : '—'}
              </span>
            </div>
          );
        })}
      </div>

      <main className="flex min-h-0 flex-1 items-stretch justify-between gap-2 sm:gap-3.5">
        <HandPad side="left" active={leftActive} phase={phase} handlers={leftPadHandlers} />

        <section
          aria-live="polite"
          className="flex min-h-0 min-w-0 flex-1 flex-col items-center px-1 text-center sm:px-3"
        >
          <ScramblePreview scramble={scramble} phase={phase} isLoading={isScrambleLoading} />

          <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center">
            <span
              className={`mt-0.5 text-[10px] font-bold tracking-[0.15em] uppercase transition-all duration-150 sm:text-[11px] [@media(min-height:540px)]:mt-2 ${phaseBadge.className}`}
            >
              {phaseBadge.text}
            </span>

            <div
              data-testid="timer-display"
              className={`timer-digits mt-0 font-mono text-[clamp(2.35rem,min(7.2vw,13dvh),5.75rem)] leading-none font-extrabold tracking-tight transition-all duration-150 [@media(min-height:540px)]:mt-1.5 ${getClockClassName(
                phase,
              )}`}
            >
              {formatTimerMs(elapsedMs)}
            </div>

            <div className="mt-1.5 [@media(min-height:540px)]:mt-3.5">
              <StatusLeds phase={phase} holdProgress={holdProgress} />
            </div>

            {isStopped && lastSolve && (
              <div className="flex w-full justify-center [@media(max-height:539px)]:[&_[data-testid=result-banner]]:mt-1.5 [@media(max-height:539px)]:[&_[data-testid=result-banner]]:px-3 [@media(max-height:539px)]:[&_[data-testid=result-banner]]:py-1.5 [@media(max-height:539px)]:[&_[data-testid=result-banner]_button]:py-1 [@media(max-height:539px)]:[&_[data-testid=result-banner]_button]:text-xs [@media(max-height:539px)]:[&_[data-testid=result-banner]_p]:mt-0.5 [@media(max-height:539px)]:[&_[data-testid=result-banner]_p]:text-xs [@media(max-height:539px)]:[&_[data-testid=result-banner]>div]:mt-1.5">
                <ResultBanner
                  lastSolve={lastSolve}
                  onNextSolve={onNextSolve}
                  title={`Lượt ${currentRound}/${AO5_SIZE} vừa giải`}
                  nextButtonLabel={`Qua lượt ${Math.min(AO5_SIZE, currentRound + 1)}/${AO5_SIZE}`}
                  saveStatus={saveStatus}
                />
              </div>
            )}
          </div>
        </section>

        <HandPad side="right" active={rightActive} phase={phase} handlers={rightPadHandlers} />
      </main>

      {touchHint && (
        <div
          data-testid="touch-hint"
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-3 left-1/2 z-40 max-w-[92vw] -translate-x-1/2 rounded-full border border-[#FBBF24] bg-[#FFFBEB]/95 px-3.5 py-1.5 text-center text-xs font-medium text-[#92400E] shadow-md backdrop-blur-sm"
        >
          {touchHint}
        </div>
      )}

      {touchDebug && (
        <div
          data-testid="touch-debug"
          className="pointer-events-none fixed bottom-2 left-2 z-40 rounded-lg border border-[#E5DDD0] bg-white/95 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#0369A1] shadow-sm"
        >
          {`maxTouchPoints:${touchDebug.maxTouchPoints} touches:${touchDebug.touchesLength} L: ${touchDebug.leftCount} R: ${touchDebug.rightCount} ${touchDebug.lastEvent} ${touchDebug.phase}`}
        </div>
      )}
    </div>
  );
}
