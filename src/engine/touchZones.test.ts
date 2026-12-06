import { describe, expect, it } from 'vitest';
import {
  HOLD_CANCEL_GRACE_MS,
  IDLE_CANCEL_GRACE_MS,
  STOP_CANCEL_GRACE_MS,
  applyTouchEvent,
  classifyTouchSide,
  clearGraceTimersOnPhaseChange,
  createInitialTouchZoneState,
  evaluateActiveTouches,
  getCancelGraceMsForPhase,
  getNextGraceExpiryMs,
  resolveEffectiveTouchZones,
  type ContainerBounds,
  type TouchPoint,
} from './touchZones';

const BOUNDS: ContainerBounds = { left: 0, width: 390 };

describe('touchZones classification, counts & multi-touch', () => {
  it('classifies outer safe-area edges and near-center 50/50 split accurately', () => {
    expect(classifyTouchSide(0, BOUNDS)).toBe('left');
    expect(classifyTouchSide(BOUNDS.width, BOUNDS)).toBe('right');
    expect(classifyTouchSide(BOUNDS.width / 2 - 1, BOUNDS)).toBe('left');
    expect(classifyTouchSide(BOUNDS.width / 2, BOUNDS)).toBe('right');

    const offsetBounds: ContainerBounds = { left: 100, width: 400 };
    expect(classifyTouchSide(299.9, offsetBounds)).toBe('left');
    expect(classifyTouchSide(300, offsetBounds)).toBe('right');
  });

  it('returns null for invalid bounds or non-finite coordinates', () => {
    expect(classifyTouchSide(100, { left: 0, width: 0 })).toBeNull();
    expect(classifyTouchSide(100, { left: 0, width: -10 })).toBeNull();
    expect(classifyTouchSide(Number.NaN, BOUNDS)).toBeNull();
    expect(classifyTouchSide(Number.POSITIVE_INFINITY, BOUNDS)).toBeNull();
    expect(classifyTouchSide(100, { left: Number.NaN, width: 390 })).toBeNull();
  });

  it('ensures a single touch point never activates both sides', () => {
    for (const clientX of [0, 1, 194, 195, 389, 390]) {
      const result = evaluateActiveTouches([{ identifier: 1, clientX }], BOUNDS);
      expect(result.leftActive && result.rightActive).toBe(false);
      expect(result.leftActive || result.rightActive).toBe(true);
      expect(result.totalCount).toBe(1);
    }
  });

  it('counts 4+4 (8 simultaneous touches) with exact leftCount, rightCount, and totalCount', () => {
    const leftHand: TouchPoint[] = [
      { identifier: 1, clientX: 0 },
      { identifier: 2, clientX: 45 },
      { identifier: 3, clientX: 110 },
      { identifier: 4, clientX: 194 },
    ];
    const rightHand: TouchPoint[] = [
      { identifier: 5, clientX: 195 },
      { identifier: 6, clientX: 250 },
      { identifier: 7, clientX: 320 },
      { identifier: 8, clientX: 390 },
    ];

    expect(evaluateActiveTouches(leftHand, BOUNDS)).toEqual({
      leftActive: true,
      rightActive: false,
      leftCount: 4,
      rightCount: 0,
      totalCount: 4,
    });

    expect(evaluateActiveTouches(rightHand, BOUNDS)).toEqual({
      leftActive: false,
      rightActive: true,
      leftCount: 0,
      rightCount: 4,
      totalCount: 4,
    });

    expect(evaluateActiveTouches([...leftHand, ...rightHand], BOUNDS)).toEqual({
      leftActive: true,
      rightActive: true,
      leftCount: 4,
      rightCount: 4,
      totalCount: 8,
    });
  });

  it('skips a single ignored button touch when phase !== RUNNING, but counts 100% of screen when >= 2 touches or phase === RUNNING', () => {
    const singleIgnored: TouchPoint[] = [{ identifier: 1, clientX: 40 }];
    const multiWithIgnored: TouchPoint[] = [
      { identifier: 1, clientX: 40 },
      { identifier: 2, clientX: 340 },
    ];
    const ignoredIds = new Set([1]);

    for (const phase of ['IDLE', 'HOLDING', 'READY', 'STOPPED'] as const) {
      expect(evaluateActiveTouches(singleIgnored, BOUNDS, ignoredIds, phase)).toEqual({
        leftActive: false,
        rightActive: false,
        leftCount: 0,
        rightCount: 0,
        totalCount: 0,
      });

      expect(evaluateActiveTouches(multiWithIgnored, BOUNDS, ignoredIds, phase)).toEqual({
        leftActive: true,
        rightActive: true,
        leftCount: 1,
        rightCount: 1,
        totalCount: 2,
      });
    }

    expect(evaluateActiveTouches(singleIgnored, BOUNDS, ignoredIds, 'RUNNING')).toEqual({
      leftActive: true,
      rightActive: false,
      leftCount: 1,
      rightCount: 0,
      totalCount: 1,
    });

    expect(evaluateActiveTouches(multiWithIgnored, BOUNDS, ignoredIds, 'RUNNING')).toEqual({
      leftActive: true,
      rightActive: true,
      leftCount: 1,
      rightCount: 1,
      totalCount: 2,
    });
  });
});

describe('touchZones cancel grace windows', () => {
  it('returns phase-specific cancel grace durations', () => {
    expect(getCancelGraceMsForPhase('IDLE')).toBe(IDLE_CANCEL_GRACE_MS);
    expect(getCancelGraceMsForPhase('HOLDING')).toBe(HOLD_CANCEL_GRACE_MS);
    expect(getCancelGraceMsForPhase('RUNNING')).toBe(STOP_CANCEL_GRACE_MS);
    expect(getCancelGraceMsForPhase('READY')).toBe(0);
    expect(getCancelGraceMsForPhase('STOPPED')).toBe(0);
  });

  it('in IDLE, touchcancel holds first palm active for IDLE_CANCEL_GRACE_MS (200ms) so staggered second palm enters HOLDING', () => {
    let state = createInitialTouchZoneState();

    state = applyTouchEvent(state, {
      kind: 'touchstart',
      touches: [{ identifier: 1, clientX: 60 }],
      changedTouches: [{ identifier: 1, clientX: 60 }],
      bounds: BOUNDS,
      phase: 'IDLE',
      now: 500,
    });
    state = applyTouchEvent(state, {
      kind: 'touchcancel',
      touches: [],
      changedTouches: [{ identifier: 1, clientX: 60 }],
      bounds: BOUNDS,
      phase: 'IDLE',
      now: 530,
    });

    expect(state.leftGraceUntilMs).toBe(530 + IDLE_CANCEL_GRACE_MS);
    expect(resolveEffectiveTouchZones(state, 'IDLE', 580)).toEqual({
      leftActive: true,
      rightActive: false,
      rawLeftActive: false,
      rawRightActive: false,
      leftCount: 0,
      rightCount: 0,
      totalCount: 0,
      leftInGraceOnly: true,
      rightInGraceOnly: false,
    });

    const rightLands = applyTouchEvent(state, {
      kind: 'touchstart',
      touches: [{ identifier: 2, clientX: 320 }],
      changedTouches: [{ identifier: 2, clientX: 320 }],
      bounds: BOUNDS,
      phase: 'IDLE',
      now: 580,
    });
    expect(resolveEffectiveTouchZones(rightLands, 'IDLE', 580)).toEqual({
      leftActive: true,
      rightActive: true,
      rawLeftActive: false,
      rawRightActive: true,
      leftCount: 0,
      rightCount: 1,
      totalCount: 1,
      leftInGraceOnly: true,
      rightInGraceOnly: false,
    });
  });

  it('in HOLDING, touchcancel holds side active for HOLD_CANCEL_GRACE_MS (200ms) and expires at 200ms', () => {
    let state = createInitialTouchZoneState();
    state = applyTouchEvent(state, {
      kind: 'touchstart',
      touches: [
        { identifier: 1, clientX: 50 },
        { identifier: 2, clientX: 300 },
      ],
      changedTouches: [
        { identifier: 1, clientX: 50 },
        { identifier: 2, clientX: 300 },
      ],
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 2000,
    });

    state = applyTouchEvent(state, {
      kind: 'touchcancel',
      touches: [{ identifier: 1, clientX: 50 }],
      changedTouches: [{ identifier: 2, clientX: 300 }],
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 2100,
    });

    expect(state.rawLeftActive).toBe(true);
    expect(state.rawRightActive).toBe(false);
    expect(state.leftCount).toBe(1);
    expect(state.rightCount).toBe(0);
    expect(state.totalCount).toBe(1);
    expect(state.rightGraceUntilMs).toBe(2100 + HOLD_CANCEL_GRACE_MS);

    expect(resolveEffectiveTouchZones(state, 'HOLDING', 2100 + HOLD_CANCEL_GRACE_MS - 1)).toEqual({
      leftActive: true,
      rightActive: true,
      rawLeftActive: true,
      rawRightActive: false,
      leftCount: 1,
      rightCount: 0,
      totalCount: 1,
      leftInGraceOnly: false,
      rightInGraceOnly: true,
    });

    expect(resolveEffectiveTouchZones(state, 'HOLDING', 2100 + HOLD_CANCEL_GRACE_MS)).toEqual({
      leftActive: true,
      rightActive: false,
      rawLeftActive: true,
      rawRightActive: false,
      leftCount: 1,
      rightCount: 0,
      totalCount: 1,
      leftInGraceOnly: false,
      rightInGraceOnly: false,
    });
  });

  it('in RUNNING, touchcancel holds side active for STOP_CANCEL_GRACE_MS (350ms) so staggered second palm stops, then expires at 350ms', () => {
    let state = createInitialTouchZoneState();

    state = applyTouchEvent(state, {
      kind: 'touchstart',
      touches: [{ identifier: 1, clientX: 60 }],
      changedTouches: [{ identifier: 1, clientX: 60 }],
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 1000,
    });
    state = applyTouchEvent(state, {
      kind: 'touchcancel',
      touches: [],
      changedTouches: [{ identifier: 1, clientX: 60 }],
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 1010,
    });

    const expectedExpiry = 1010 + STOP_CANCEL_GRACE_MS;
    expect(state.leftGraceUntilMs).toBe(expectedExpiry);
    expect(state.rightGraceUntilMs).toBeNull();
    expect(getNextGraceExpiryMs(state, 'RUNNING', 1100)).toBe(expectedExpiry);

    expect(resolveEffectiveTouchZones(state, 'RUNNING', 1200)).toEqual({
      leftActive: true,
      rightActive: false,
      rawLeftActive: false,
      rawRightActive: false,
      leftCount: 0,
      rightCount: 0,
      totalCount: 0,
      leftInGraceOnly: true,
      rightInGraceOnly: false,
    });

    const staggeredRight = applyTouchEvent(state, {
      kind: 'touchstart',
      touches: [{ identifier: 2, clientX: 320 }],
      changedTouches: [{ identifier: 2, clientX: 320 }],
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 1200,
    });
    expect(resolveEffectiveTouchZones(staggeredRight, 'RUNNING', 1200)).toEqual({
      leftActive: true,
      rightActive: true,
      rawLeftActive: false,
      rawRightActive: true,
      leftCount: 0,
      rightCount: 1,
      totalCount: 1,
      leftInGraceOnly: true,
      rightInGraceOnly: false,
    });

    expect(resolveEffectiveTouchZones(state, 'RUNNING', expectedExpiry)).toEqual({
      leftActive: false,
      rightActive: false,
      rawLeftActive: false,
      rawRightActive: false,
      leftCount: 0,
      rightCount: 0,
      totalCount: 0,
      leftInGraceOnly: false,
      rightInGraceOnly: false,
    });
    expect(getNextGraceExpiryMs(state, 'RUNNING', expectedExpiry)).toBeNull();
  });

  it('touchend on left clears ONLY left grace while keeping right grace intact', () => {
    let state = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchcancel',
      touches: [],
      changedTouches: [
        { identifier: 1, clientX: 60 },
        { identifier: 2, clientX: 310 },
      ],
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 1100,
    });
    expect(state.leftGraceUntilMs).toBe(1100 + HOLD_CANCEL_GRACE_MS);
    expect(state.rightGraceUntilMs).toBe(1100 + HOLD_CANCEL_GRACE_MS);

    // touchend on LEFT clears ONLY left grace, preserving right grace
    state = applyTouchEvent(state, {
      kind: 'touchend',
      touches: [],
      changedTouches: [{ identifier: 1, clientX: 60 }],
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 1120,
    });
    expect(state.leftGraceUntilMs).toBeNull();
    expect(state.rightGraceUntilMs).toBe(1100 + HOLD_CANCEL_GRACE_MS);
    expect(resolveEffectiveTouchZones(state, 'HOLDING', 1120)).toMatchObject({
      leftActive: false,
      rightActive: true,
      leftInGraceOnly: false,
      rightInGraceOnly: true,
    });

    // touchend on RIGHT clears right grace
    state = applyTouchEvent(state, {
      kind: 'touchend',
      touches: [],
      changedTouches: [{ identifier: 2, clientX: 310 }],
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 1130,
    });
    expect(state.rightGraceUntilMs).toBeNull();
  });

  it('ignores single ignored-button touchcancel outside RUNNING, but grants grace in RUNNING', () => {
    const ignoredIds = new Set([99]);
    const initial = createInitialTouchZoneState();

    const holdingCancel = applyTouchEvent(initial, {
      kind: 'touchcancel',
      touches: [],
      changedTouches: [{ identifier: 99, clientX: 40 }],
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 500,
      ignoredIds,
    });
    expect(holdingCancel.leftGraceUntilMs).toBeNull();

    const runningCancel = applyTouchEvent(initial, {
      kind: 'touchcancel',
      touches: [],
      changedTouches: [{ identifier: 99, clientX: 40 }],
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 500,
      ignoredIds,
    });
    expect(runningCancel.leftGraceUntilMs).toBe(500 + STOP_CANCEL_GRACE_MS);
  });

  it('READY and STOPPED have 0ms grace on both touchend and touchcancel', () => {
    for (const phase of ['READY', 'STOPPED'] as const) {
      let state = applyTouchEvent(createInitialTouchZoneState(), {
        kind: 'touchstart',
        touches: [
          { identifier: 1, clientX: 40 },
          { identifier: 2, clientX: 350 },
        ],
        changedTouches: [
          { identifier: 1, clientX: 40 },
          { identifier: 2, clientX: 350 },
        ],
        bounds: BOUNDS,
        phase,
        now: 3000,
      });

      state = applyTouchEvent(state, {
        kind: 'touchcancel',
        touches: [{ identifier: 2, clientX: 350 }],
        changedTouches: [{ identifier: 1, clientX: 40 }],
        bounds: BOUNDS,
        phase,
        now: 3050,
      });
      expect(state.leftGraceUntilMs).toBeNull();
      expect(resolveEffectiveTouchZones(state, phase, 3050)).toEqual({
        leftActive: false,
        rightActive: true,
        rawLeftActive: false,
        rawRightActive: true,
        leftCount: 0,
        rightCount: 1,
        totalCount: 1,
        leftInGraceOnly: false,
        rightInGraceOnly: false,
      });

      state = applyTouchEvent(state, {
        kind: 'touchend',
        touches: [],
        changedTouches: [{ identifier: 2, clientX: 350 }],
        bounds: BOUNDS,
        phase,
        now: 3060,
      });
      expect(state.rightGraceUntilMs).toBeNull();
      expect(resolveEffectiveTouchZones(state, phase, 3060)).toEqual({
        leftActive: false,
        rightActive: false,
        rawLeftActive: false,
        rawRightActive: false,
        leftCount: 0,
        rightCount: 0,
        totalCount: 0,
        leftInGraceOnly: false,
        rightInGraceOnly: false,
      });
    }
  });

  it('clearGraceTimersOnPhaseChange clears grace on READY and STOPPED, while preserving grace across IDLE -> HOLDING', () => {
    const idleWithGrace = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchcancel',
      touches: [],
      changedTouches: [{ identifier: 1, clientX: 50 }],
      bounds: BOUNDS,
      phase: 'IDLE',
      now: 4000,
    });
    expect(idleWithGrace.leftGraceUntilMs).toBe(4000 + IDLE_CANCEL_GRACE_MS);

    expect(clearGraceTimersOnPhaseChange(idleWithGrace, 'HOLDING')).toBe(idleWithGrace);
    expect(clearGraceTimersOnPhaseChange(idleWithGrace, 'IDLE')).toBe(idleWithGrace);
    expect(clearGraceTimersOnPhaseChange(idleWithGrace, 'RUNNING')).toBe(idleWithGrace);

    for (const nextPhase of ['READY', 'STOPPED'] as const) {
      const cleared = clearGraceTimersOnPhaseChange(idleWithGrace, nextPhase);
      expect(cleared.leftGraceUntilMs).toBeNull();
      expect(cleared.rightGraceUntilMs).toBeNull();
    }
  });
});

describe('touchZones cancelReason detection', () => {
  it('detects ios-touch-limit when maxTouchPoints <= 5 and peak >= 5 touches cancel to 0', () => {
    const fiveTouches: TouchPoint[] = [
      { identifier: 1, clientX: 30 },
      { identifier: 2, clientX: 70 },
      { identifier: 3, clientX: 110 },
      { identifier: 4, clientX: 280 },
      { identifier: 5, clientX: 340 },
    ];

    let state = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchstart',
      touches: fiveTouches,
      changedTouches: fiveTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 1000,
      maxTouchPoints: 5,
    });
    expect(state.cancelReason).toBeNull();

    state = applyTouchEvent(state, {
      kind: 'touchcancel',
      touches: [],
      changedTouches: fiveTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 1020,
      maxTouchPoints: 5,
    });
    expect(state.cancelReason).toBe('ios-touch-limit');
  });

  it('detects android-system-gesture when maxTouchPoints > 5 and peak >= 3 touches cancel to 0', () => {
    const threeTouches: TouchPoint[] = [
      { identifier: 1, clientX: 40 },
      { identifier: 2, clientX: 90 },
      { identifier: 3, clientX: 320 },
    ];

    let state = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchstart',
      touches: threeTouches,
      changedTouches: threeTouches,
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 2000,
      maxTouchPoints: 10,
    });
    expect(state.cancelReason).toBeNull();

    state = applyTouchEvent(state, {
      kind: 'touchcancel',
      touches: [],
      changedTouches: threeTouches,
      bounds: BOUNDS,
      phase: 'HOLDING',
      now: 2030,
      maxTouchPoints: 10,
    });
    expect(state.cancelReason).toBe('android-system-gesture');
  });

  it('returns null cancelReason when below thresholds, touches remain active, maxTouchPoints omitted, or non-cancel event', () => {
    const twoTouches: TouchPoint[] = [
      { identifier: 1, clientX: 40 },
      { identifier: 2, clientX: 320 },
    ];
    const fourTouches: TouchPoint[] = [
      { identifier: 1, clientX: 30 },
      { identifier: 2, clientX: 70 },
      { identifier: 3, clientX: 280 },
      { identifier: 4, clientX: 340 },
    ];

    // iOS with only 4 touches (< 5) -> null
    const iosUnder = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchcancel',
      touches: [],
      changedTouches: fourTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 3000,
      maxTouchPoints: 5,
    });
    expect(iosUnder.cancelReason).toBeNull();

    // Android with only 2 touches (< 3) -> null
    const androidUnder = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchcancel',
      touches: [],
      changedTouches: twoTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 3000,
      maxTouchPoints: 10,
    });
    expect(androidUnder.cancelReason).toBeNull();

    // Active touches remain (totalCount > 0) -> null
    const partialCancel = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchcancel',
      touches: [{ identifier: 1, clientX: 30 }],
      changedTouches: fourTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 3000,
      maxTouchPoints: 10,
    });
    expect(partialCancel.cancelReason).toBeNull();

    // maxTouchPoints omitted -> null
    const omittedMax = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchcancel',
      touches: [],
      changedTouches: fourTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 3000,
    });
    expect(omittedMax.cancelReason).toBeNull();

    // touchend (non-cancel) -> null
    const nonCancel = applyTouchEvent(createInitialTouchZoneState(), {
      kind: 'touchend',
      touches: [],
      changedTouches: fourTouches,
      bounds: BOUNDS,
      phase: 'RUNNING',
      now: 3000,
      maxTouchPoints: 10,
    });
    expect(nonCancel.cancelReason).toBeNull();
  });
});
