export const HOLD_THRESHOLD_MS = 550;
export const STOP_LOCK_MS = 200;

export type TimerPhase = 'IDLE' | 'HOLDING' | 'READY' | 'RUNNING' | 'STOPPED';

export interface SolveResult {
  timeMs: number;
  scramble: string;
  completedAt: number;
}

export interface TimerState {
  phase: TimerPhase;
  leftActive: boolean;
  rightActive: boolean;
  holdStartMs: number | null;
  holdProgress: number; // 0..1
  runStartMs: number | null;
  elapsedMs: number;
  awaitingReleaseAfterStop: boolean;
  lastSolve: SolveResult | null;
}

export type TimerEffect =
  | { type: 'SOUND_TOUCH' }
  | { type: 'SOUND_READY' }
  | { type: 'SOUND_STOP' }
  | { type: 'ADVANCE_SCRAMBLE' };

export type TimerInput =
  | {
      type: 'INPUT_CHANGE';
      leftActive: boolean;
      rightActive: boolean;
      now: number;
      scramble: string;
      allowReadyPromotion?: boolean;
    }
  | {
      type: 'TICK';
      now: number;
      scramble: string;
      allowReadyPromotion?: boolean;
    }
  | { type: 'NEXT_SOLVE' };

export interface StepResult {
  state: TimerState;
  effects: TimerEffect[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Creates the initial idle state for the Stackmat timer FSM.
 */
export function createInitialTimerState(): TimerState {
  return {
    phase: 'IDLE',
    leftActive: false,
    rightActive: false,
    holdStartMs: null,
    holdProgress: 0,
    runStartMs: null,
    elapsedMs: 0,
    awaitingReleaseAfterStop: false,
    lastSolve: null,
  };
}

function advancePhase(
  state: TimerState,
  now: number,
  scramble: string,
  allowReadyPromotion: boolean,
  effects: TimerEffect[],
): TimerState {
  switch (state.phase) {
    case 'IDLE': {
      if (state.leftActive && state.rightActive) {
        return {
          ...state,
          phase: 'HOLDING',
          holdStartMs: now,
          holdProgress: 0,
        };
      }
      return state;
    }

    case 'HOLDING': {
      if (!state.leftActive || !state.rightActive) {
        return {
          ...state,
          phase: 'IDLE',
          holdStartMs: null,
          holdProgress: 0,
        };
      }

      const holdStart = state.holdStartMs ?? now;
      const heldMs = now - holdStart;
      if (heldMs >= HOLD_THRESHOLD_MS) {
        if (allowReadyPromotion) {
          effects.push({ type: 'SOUND_READY' });
          return {
            ...state,
            phase: 'READY',
            holdProgress: 1,
          };
        }

        return {
          ...state,
          holdProgress: 1,
        };
      }

      return {
        ...state,
        holdProgress: clamp(heldMs / HOLD_THRESHOLD_MS, 0, 1),
      };
    }

    case 'READY': {
      if (!state.leftActive && !state.rightActive) {
        return {
          ...state,
          phase: 'RUNNING',
          runStartMs: now,
          elapsedMs: 0,
          holdStartMs: null,
          holdProgress: 0,
        };
      }
      return state;
    }

    case 'RUNNING': {
      const runStart = state.runStartMs ?? now;
      const elapsedMs = Math.max(0, now - runStart);

      if (now - runStart >= STOP_LOCK_MS && state.leftActive && state.rightActive) {
        effects.push({ type: 'SOUND_STOP' });
        return {
          ...state,
          phase: 'STOPPED',
          elapsedMs,
          lastSolve: {
            timeMs: elapsedMs,
            scramble,
            completedAt: now,
          },
          awaitingReleaseAfterStop: true,
          runStartMs: null,
          holdStartMs: null,
          holdProgress: 0,
        };
      }

      return {
        ...state,
        elapsedMs,
      };
    }

    case 'STOPPED': {
      if (!state.leftActive && !state.rightActive) {
        return state.awaitingReleaseAfterStop
          ? { ...state, awaitingReleaseAfterStop: false }
          : state;
      }

      if (!state.awaitingReleaseAfterStop && state.leftActive && state.rightActive) {
        effects.push({ type: 'ADVANCE_SCRAMBLE' });
        return {
          ...state,
          phase: 'HOLDING',
          holdStartMs: now,
          holdProgress: 0,
          elapsedMs: 0,
        };
      }

      return state;
    }
  }
}

/**
 * Pure state transition function for the Stackmat timer finite state machine.
 */
export function stepTimer(state: TimerState, input: TimerInput): StepResult {
  if (input.type === 'NEXT_SOLVE') {
    if (state.phase !== 'STOPPED') {
      return { state, effects: [] };
    }

    return {
      state: {
        ...state,
        phase: 'IDLE',
        holdStartMs: null,
        holdProgress: 0,
        runStartMs: null,
        elapsedMs: 0,
        awaitingReleaseAfterStop: false,
      },
      effects: [{ type: 'ADVANCE_SCRAMBLE' }],
    };
  }

  const effects: TimerEffect[] = [];
  let nextState = state;

  if (input.type === 'INPUT_CHANGE') {
    const newlyTouched =
      (!state.leftActive && input.leftActive) ||
      (!state.rightActive && input.rightActive);
    if (newlyTouched) {
      effects.push({ type: 'SOUND_TOUCH' });
    }

    nextState = {
      ...state,
      leftActive: input.leftActive,
      rightActive: input.rightActive,
    };
  }

  const allowReadyPromotion = input.allowReadyPromotion !== false;

  return {
    state: advancePhase(nextState, input.now, input.scramble, allowReadyPromotion, effects),
    effects,
  };
}

/**
 * Formats an elapsed millisecond value as `0.000` under 60s or `M:SS.mmm` at or above 60s.
 */
export function formatTimerMs(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, Math.floor(ms)) : 0;
  const millis = safeMs % 1000;
  const totalSeconds = Math.floor(safeMs / 1000);

  if (safeMs < 60_000) {
    return `${totalSeconds}.${String(millis).padStart(3, '0')}`;
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
