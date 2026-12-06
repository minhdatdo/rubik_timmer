import { describe, expect, it } from 'vitest';
import {
  HOLD_THRESHOLD_MS,
  STOP_LOCK_MS,
  createInitialTimerState,
  formatTimerMs,
  stepTimer,
  type TimerState,
} from './timerEngine';

const SCRAMBLE_A = "R U R' U' F2 L D2";
const SCRAMBLE_B = "F R U' B2 L' D R2";

function reachReady(startNow = 1000, scramble = SCRAMBLE_A): TimerState {
  let state = createInitialTimerState();
  state = stepTimer(state, {
    type: 'INPUT_CHANGE',
    leftActive: true,
    rightActive: true,
    now: startNow,
    scramble,
  }).state;
  state = stepTimer(state, {
    type: 'TICK',
    now: startNow + HOLD_THRESHOLD_MS,
    scramble,
  }).state;
  return state;
}

function reachRunning(startNow = 1000, scramble = SCRAMBLE_A): TimerState {
  const readyState = reachReady(startNow, scramble);
  return stepTimer(readyState, {
    type: 'INPUT_CHANGE',
    leftActive: false,
    rightActive: false,
    now: startNow + HOLD_THRESHOLD_MS + 50,
    scramble,
  }).state;
}

describe('timerEngine FSM', () => {
  it('starts in IDLE with cleared fields', () => {
    const initial = createInitialTimerState();
    expect(initial).toEqual({
      phase: 'IDLE',
      leftActive: false,
      rightActive: false,
      holdStartMs: null,
      holdProgress: 0,
      runStartMs: null,
      elapsedMs: 0,
      awaitingReleaseAfterStop: false,
      lastSolve: null,
    });
  });

  it('scenario 1: touching only 1 hand does not trigger HOLDING and emits SOUND_TOUCH', () => {
    const initial = createInitialTimerState();

    const leftOnly = stepTimer(initial, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: false,
      now: 100,
      scramble: SCRAMBLE_A,
    });
    expect(leftOnly.state.phase).toBe('IDLE');
    expect(leftOnly.state.leftActive).toBe(true);
    expect(leftOnly.state.rightActive).toBe(false);
    expect(leftOnly.state.holdStartMs).toBeNull();
    expect(leftOnly.effects).toEqual([{ type: 'SOUND_TOUCH' }]);

    const released = stepTimer(leftOnly.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: false,
      now: 150,
      scramble: SCRAMBLE_A,
    });
    expect(released.effects).toEqual([]);

    const rightOnly = stepTimer(released.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: true,
      now: 200,
      scramble: SCRAMBLE_A,
    });
    expect(rightOnly.state.phase).toBe('IDLE');
    expect(rightOnly.state.rightActive).toBe(true);
    expect(rightOnly.effects).toEqual([{ type: 'SOUND_TOUCH' }]);
  });

  it('scenario 2: holding both hands then releasing before 550ms returns to IDLE', () => {
    const initial = createInitialTimerState();

    const holdStart = stepTimer(initial, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: 1000,
      scramble: SCRAMBLE_A,
    });
    expect(holdStart.state.phase).toBe('HOLDING');
    expect(holdStart.state.holdStartMs).toBe(1000);
    expect(holdStart.state.holdProgress).toBe(0);
    expect(holdStart.effects).toEqual([{ type: 'SOUND_TOUCH' }]);

    const halfway = stepTimer(holdStart.state, {
      type: 'TICK',
      now: 1000 + HOLD_THRESHOLD_MS / 2,
      scramble: SCRAMBLE_A,
    });
    expect(halfway.state.phase).toBe('HOLDING');
    expect(halfway.state.holdProgress).toBeCloseTo(0.5, 5);
    expect(halfway.effects).toEqual([]);

    const earlyRelease = stepTimer(halfway.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: true,
      now: 1000 + HOLD_THRESHOLD_MS - 1,
      scramble: SCRAMBLE_A,
    });
    expect(earlyRelease.state.phase).toBe('IDLE');
    expect(earlyRelease.state.holdStartMs).toBeNull();
    expect(earlyRelease.state.holdProgress).toBe(0);
    expect(earlyRelease.effects).toEqual([]);
  });

  it('scenario 3: holding both hands for >= 550ms transitions to READY with holdProgress === 1 and SOUND_READY', () => {
    const holdStart = stepTimer(createInitialTimerState(), {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: 2000,
      scramble: SCRAMBLE_A,
    });

    const ready = stepTimer(holdStart.state, {
      type: 'TICK',
      now: 2000 + HOLD_THRESHOLD_MS,
      scramble: SCRAMBLE_A,
    });
    expect(ready.state.phase).toBe('READY');
    expect(ready.state.holdProgress).toBe(1);
    expect(ready.effects).toEqual([{ type: 'SOUND_READY' }]);

    // Subsequent ticks while still holding stay READY without re-emitting SOUND_READY
    const extraTick = stepTimer(ready.state, {
      type: 'TICK',
      now: 2000 + HOLD_THRESHOLD_MS + 300,
      scramble: SCRAMBLE_A,
    });
    expect(extraTick.state.phase).toBe('READY');
    expect(extraTick.state.holdProgress).toBe(1);
    expect(extraTick.effects).toEqual([]);
  });

  it('scenario 4: in READY, releasing 1 hand stays READY; releasing both hands starts RUNNING', () => {
    const ready = reachReady(1000, SCRAMBLE_A);
    expect(ready.phase).toBe('READY');

    const oneHandUp = stepTimer(ready, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: true,
      now: 1700,
      scramble: SCRAMBLE_A,
    });
    expect(oneHandUp.state.phase).toBe('READY');
    expect(oneHandUp.state.runStartMs).toBeNull();
    expect(oneHandUp.effects).toEqual([]);

    const bothHandsUp = stepTimer(oneHandUp.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: false,
      now: 1720,
      scramble: SCRAMBLE_A,
    });
    expect(bothHandsUp.state.phase).toBe('RUNNING');
    expect(bothHandsUp.state.runStartMs).toBe(1720);
    expect(bothHandsUp.state.elapsedMs).toBe(0);
    expect(bothHandsUp.state.holdStartMs).toBeNull();
    expect(bothHandsUp.state.holdProgress).toBe(0);
    expect(bothHandsUp.effects).toEqual([]);
  });

  it('scenario 5: in RUNNING, touching both hands before STOP_LOCK_MS (200ms) does not stop the timer', () => {
    const running = reachRunning(1000, SCRAMBLE_A);
    const runStart = running.runStartMs!;

    const tooEarlyStop = stepTimer(running, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: runStart + STOP_LOCK_MS - 1,
      scramble: SCRAMBLE_A,
    });
    expect(tooEarlyStop.state.phase).toBe('RUNNING');
    expect(tooEarlyStop.state.elapsedMs).toBe(STOP_LOCK_MS - 1);
    expect(tooEarlyStop.state.lastSolve).toBeNull();
    expect(tooEarlyStop.effects).toEqual([{ type: 'SOUND_TOUCH' }]);

    // Releasing again keeps timer running
    const liftAgain = stepTimer(tooEarlyStop.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: false,
      now: runStart + STOP_LOCK_MS + 50,
      scramble: SCRAMBLE_A,
    });
    expect(liftAgain.state.phase).toBe('RUNNING');
    expect(liftAgain.state.elapsedMs).toBe(STOP_LOCK_MS + 50);
  });

  it('scenario 6: in RUNNING, touching both hands at or after 200ms stops timer, records timeMs and preserves scramble', () => {
    const running = reachRunning(1000, SCRAMBLE_A);
    const runStart = running.runStartMs!;

    const midTick = stepTimer(running, {
      type: 'TICK',
      now: runStart + 5432,
      scramble: SCRAMBLE_A,
    });
    expect(midTick.state.phase).toBe('RUNNING');
    expect(midTick.state.elapsedMs).toBe(5432);

    const stopped = stepTimer(midTick.state, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: runStart + 12345,
      scramble: SCRAMBLE_A,
    });
    expect(stopped.state.phase).toBe('STOPPED');
    expect(stopped.state.elapsedMs).toBe(12345);
    expect(stopped.state.runStartMs).toBeNull();
    expect(stopped.state.awaitingReleaseAfterStop).toBe(true);
    expect(stopped.state.lastSolve).toEqual({
      timeMs: 12345,
      scramble: SCRAMBLE_A,
      completedAt: runStart + 12345,
    });
    expect(stopped.effects).toEqual([{ type: 'SOUND_TOUCH' }, { type: 'SOUND_STOP' }]);
  });

  it('scenario 7: in STOPPED, holding hands does not restart; releasing both hands unlocks next HOLDING with ADVANCE_SCRAMBLE', () => {
    const running = reachRunning(1000, SCRAMBLE_A);
    const runStart = running.runStartMs!;

    const stopped = stepTimer(running, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: runStart + 4000,
      scramble: SCRAMBLE_A,
    }).state;

    // Lifting only 1 hand and touching back down must NOT unlock or start HOLDING
    const oneHandReleased = stepTimer(stopped, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: false,
      now: runStart + 4100,
      scramble: SCRAMBLE_A,
    });
    expect(oneHandReleased.state.phase).toBe('STOPPED');
    expect(oneHandReleased.state.awaitingReleaseAfterStop).toBe(true);

    const retouchedWithoutFullRelease = stepTimer(oneHandReleased.state, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: runStart + 4200,
      scramble: SCRAMBLE_A,
    });
    expect(retouchedWithoutFullRelease.state.phase).toBe('STOPPED');
    expect(retouchedWithoutFullRelease.state.awaitingReleaseAfterStop).toBe(true);
    expect(retouchedWithoutFullRelease.effects).toEqual([{ type: 'SOUND_TOUCH' }]);

    // Lifting BOTH hands unlocks awaitingReleaseAfterStop while staying STOPPED
    const bothReleased = stepTimer(retouchedWithoutFullRelease.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: false,
      now: runStart + 4300,
      scramble: SCRAMBLE_A,
    });
    expect(bothReleased.state.phase).toBe('STOPPED');
    expect(bothReleased.state.awaitingReleaseAfterStop).toBe(false);
    expect(bothReleased.state.elapsedMs).toBe(4000);
    expect(bothReleased.state.lastSolve?.scramble).toBe(SCRAMBLE_A);
    expect(bothReleased.effects).toEqual([]);

    // Touching 1 hand after full release stays STOPPED
    const oneHandNext = stepTimer(bothReleased.state, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: false,
      now: runStart + 4400,
      scramble: SCRAMBLE_B,
    });
    expect(oneHandNext.state.phase).toBe('STOPPED');
    expect(oneHandNext.effects).toEqual([{ type: 'SOUND_TOUCH' }]);

    // Touching second hand enters HOLDING for the next solve and emits ADVANCE_SCRAMBLE
    const nextHold = stepTimer(oneHandNext.state, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: runStart + 4450,
      scramble: SCRAMBLE_B,
    });
    expect(nextHold.state.phase).toBe('HOLDING');
    expect(nextHold.state.holdStartMs).toBe(runStart + 4450);
    expect(nextHold.state.holdProgress).toBe(0);
    expect(nextHold.state.elapsedMs).toBe(0);
    expect(nextHold.effects).toEqual([
      { type: 'SOUND_TOUCH' },
      { type: 'ADVANCE_SCRAMBLE' },
    ]);
  });

  it('NEXT_SOLVE transitions STOPPED -> IDLE, keeps active pads and lastSolve, and emits ADVANCE_SCRAMBLE', () => {
    const running = reachRunning(1000, SCRAMBLE_A);
    const runStart = running.runStartMs!;

    const stopped = stepTimer(running, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: runStart + 3210,
      scramble: SCRAMBLE_A,
    }).state;

    const nextSolve = stepTimer(stopped, { type: 'NEXT_SOLVE' });
    expect(nextSolve.state).toEqual({
      phase: 'IDLE',
      leftActive: true,
      rightActive: true,
      holdStartMs: null,
      holdProgress: 0,
      runStartMs: null,
      elapsedMs: 0,
      awaitingReleaseAfterStop: false,
      lastSolve: {
        timeMs: 3210,
        scramble: SCRAMBLE_A,
        completedAt: runStart + 3210,
      },
    });
    expect(nextSolve.effects).toEqual([{ type: 'ADVANCE_SCRAMBLE' }]);
  });

  it('NEXT_SOLVE is a no-op outside STOPPED', () => {
    const running = reachRunning(1000, SCRAMBLE_A);
    const ignored = stepTimer(running, { type: 'NEXT_SOLVE' });
    expect(ignored.state).toBe(running);
    expect(ignored.effects).toEqual([]);
  });

  it('does not emit SOUND_TOUCH when pads remain held without new activations', () => {
    const initial = createInitialTimerState();
    const first = stepTimer(initial, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: false,
      now: 100,
      scramble: SCRAMBLE_A,
    });
    expect(first.effects).toEqual([{ type: 'SOUND_TOUCH' }]);

    const repeat = stepTimer(first.state, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: false,
      now: 120,
      scramble: SCRAMBLE_A,
    });
    expect(repeat.effects).toEqual([]);
  });

  it('holds back READY when allowReadyPromotion is false until confirmed by TICK or INPUT_CHANGE', () => {
    const holdStart = stepTimer(createInitialTimerState(), {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: 1000,
      scramble: SCRAMBLE_A,
      allowReadyPromotion: false,
    });
    expect(holdStart.state.phase).toBe('HOLDING');

    const heldBlockedTick = stepTimer(holdStart.state, {
      type: 'TICK',
      now: 1000 + HOLD_THRESHOLD_MS,
      scramble: SCRAMBLE_A,
      allowReadyPromotion: false,
    });
    expect(heldBlockedTick.state.phase).toBe('HOLDING');
    expect(heldBlockedTick.state.holdProgress).toBe(1);
    expect(heldBlockedTick.effects).toEqual([]);

    const heldBlockedInput = stepTimer(heldBlockedTick.state, {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: 1000 + HOLD_THRESHOLD_MS + 40,
      scramble: SCRAMBLE_A,
      allowReadyPromotion: false,
    });
    expect(heldBlockedInput.state.phase).toBe('HOLDING');
    expect(heldBlockedInput.state.holdProgress).toBe(1);
    expect(heldBlockedInput.effects).toEqual([]);

    const confirmed = stepTimer(heldBlockedInput.state, {
      type: 'TICK',
      now: 1000 + HOLD_THRESHOLD_MS + 80,
      scramble: SCRAMBLE_A,
      allowReadyPromotion: true,
    });
    expect(confirmed.state.phase).toBe('READY');
    expect(confirmed.state.holdProgress).toBe(1);
    expect(confirmed.effects).toEqual([{ type: 'SOUND_READY' }]);
  });

  it('cancels back to IDLE when allowReadyPromotion is false and a hand releases after threshold', () => {
    const holdStart = stepTimer(createInitialTimerState(), {
      type: 'INPUT_CHANGE',
      leftActive: true,
      rightActive: true,
      now: 1000,
      scramble: SCRAMBLE_A,
    });

    const heldBlocked = stepTimer(holdStart.state, {
      type: 'TICK',
      now: 1000 + HOLD_THRESHOLD_MS + 50,
      scramble: SCRAMBLE_A,
      allowReadyPromotion: false,
    });
    expect(heldBlocked.state.phase).toBe('HOLDING');
    expect(heldBlocked.state.holdProgress).toBe(1);

    const cancelled = stepTimer(heldBlocked.state, {
      type: 'INPUT_CHANGE',
      leftActive: false,
      rightActive: true,
      now: 1000 + HOLD_THRESHOLD_MS + 100,
      scramble: SCRAMBLE_A,
      allowReadyPromotion: false,
    });
    expect(cancelled.state.phase).toBe('IDLE');
    expect(cancelled.state.holdStartMs).toBeNull();
    expect(cancelled.state.holdProgress).toBe(0);
    expect(cancelled.effects).toEqual([]);
  });
});

describe('formatTimerMs', () => {
  it('clamps negative and non-finite values to 0.000', () => {
    expect(formatTimerMs(-1)).toBe('0.000');
    expect(formatTimerMs(-9999)).toBe('0.000');
    expect(formatTimerMs(Number.NaN)).toBe('0.000');
    expect(formatTimerMs(0)).toBe('0.000');
  });

  it('formats durations under 60 seconds as S.mmm', () => {
    expect(formatTimerMs(8)).toBe('0.008');
    expect(formatTimerMs(12345)).toBe('12.345');
    expect(formatTimerMs(59999)).toBe('59.999');
    expect(formatTimerMs(59999.9)).toBe('59.999');
  });

  it('formats durations at or over 60 seconds as M:SS.mmm', () => {
    expect(formatTimerMs(60000)).toBe('1:00.000');
    expect(formatTimerMs(65008)).toBe('1:05.008');
    expect(formatTimerMs(125430)).toBe('2:05.430');
    expect(formatTimerMs(605000)).toBe('10:05.000');
  });
});
