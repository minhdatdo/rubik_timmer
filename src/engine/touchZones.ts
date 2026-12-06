import type { TimerPhase } from './timerEngine';

export const IDLE_CANCEL_GRACE_MS = 200;
export const HOLD_CANCEL_GRACE_MS = 200;
export const STOP_CANCEL_GRACE_MS = 350;

export type PadSide = 'left' | 'right';
export type TouchCancelReason = 'ios-touch-limit' | 'android-system-gesture' | null;

export interface TouchPoint {
  readonly identifier: number;
  readonly clientX: number;
}

export interface ContainerBounds {
  readonly left: number;
  readonly width: number;
}

export interface ActiveTouchCounts {
  readonly leftActive: boolean;
  readonly rightActive: boolean;
  readonly leftCount: number;
  readonly rightCount: number;
  readonly totalCount: number;
}

export interface TouchZoneState {
  readonly rawLeftActive: boolean;
  readonly rawRightActive: boolean;
  readonly leftCount: number;
  readonly rightCount: number;
  readonly totalCount: number;
  readonly leftGraceUntilMs: number | null;
  readonly rightGraceUntilMs: number | null;
  readonly cancelReason: TouchCancelReason;
}

export interface EffectiveTouchZones {
  readonly leftActive: boolean;
  readonly rightActive: boolean;
  readonly rawLeftActive: boolean;
  readonly rawRightActive: boolean;
  readonly leftCount: number;
  readonly rightCount: number;
  readonly totalCount: number;
  readonly leftInGraceOnly: boolean;
  readonly rightInGraceOnly: boolean;
}

export type TouchZoneEventKind = 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel';

export interface TouchZoneEvent {
  readonly kind: TouchZoneEventKind;
  readonly touches: readonly TouchPoint[];
  readonly changedTouches: readonly TouchPoint[];
  readonly bounds: ContainerBounds;
  readonly phase: TimerPhase;
  readonly now: number;
  readonly ignoredIds?: ReadonlySet<number>;
  readonly maxTouchPoints?: number;
}

export function createInitialTouchZoneState(): TouchZoneState {
  return {
    rawLeftActive: false,
    rawRightActive: false,
    leftCount: 0,
    rightCount: 0,
    totalCount: 0,
    leftGraceUntilMs: null,
    rightGraceUntilMs: null,
    cancelReason: null,
  };
}

export function classifyTouchSide(clientX: number, bounds: ContainerBounds): PadSide | null {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(bounds.left) ||
    !Number.isFinite(bounds.width) ||
    bounds.width <= 0
  ) {
    return null;
  }

  const midpoint = bounds.left + bounds.width / 2;
  return clientX < midpoint ? 'left' : 'right';
}

export function evaluateActiveTouches(
  touches: readonly TouchPoint[],
  bounds: ContainerBounds,
  ignoredIds?: ReadonlySet<number>,
  phase?: TimerPhase,
): ActiveTouchCounts {
  let leftCount = 0;
  let rightCount = 0;
  const respectIgnored =
    phase !== 'RUNNING' &&
    touches.length === 1 &&
    ignoredIds !== undefined &&
    ignoredIds.size > 0;

  for (const touch of touches) {
    if (respectIgnored && ignoredIds.has(touch.identifier)) {
      continue;
    }

    const side = classifyTouchSide(touch.clientX, bounds);
    if (side === 'left') {
      leftCount += 1;
    } else if (side === 'right') {
      rightCount += 1;
    }
  }

  return {
    leftActive: leftCount >= 1,
    rightActive: rightCount >= 1,
    leftCount,
    rightCount,
    totalCount: leftCount + rightCount,
  };
}

export function getCancelGraceMsForPhase(phase: TimerPhase): number {
  switch (phase) {
    case 'IDLE':
      return IDLE_CANCEL_GRACE_MS;
    case 'HOLDING':
      return HOLD_CANCEL_GRACE_MS;
    case 'RUNNING':
      return STOP_CANCEL_GRACE_MS;
    case 'READY':
    case 'STOPPED':
      return 0;
  }
}

function getChangedSides(
  event: TouchZoneEvent,
): { readonly left: boolean; readonly right: boolean } {
  let left = false;
  let right = false;
  const respectIgnored =
    event.phase !== 'RUNNING' &&
    event.touches.length + event.changedTouches.length === 1 &&
    event.ignoredIds !== undefined &&
    event.ignoredIds.size > 0;

  for (const touch of event.changedTouches) {
    if (respectIgnored && event.ignoredIds!.has(touch.identifier)) {
      continue;
    }

    const side = classifyTouchSide(touch.clientX, event.bounds);
    if (side === 'left') {
      left = true;
    } else if (side === 'right') {
      right = true;
    }
  }

  return { left, right };
}

function resolveSideGrace(
  rawActive: boolean,
  prevGrace: number | null,
  changedOnSide: boolean,
  kind: TouchZoneEventKind,
  graceMs: number,
  now: number,
): number | null {
  if (rawActive) {
    return null;
  }
  if (kind === 'touchcancel' && graceMs > 0 && changedOnSide) {
    const until = now + graceMs;
    return prevGrace === null ? until : Math.max(prevGrace, until);
  }
  if (kind === 'touchend' && changedOnSide) {
    return null;
  }
  if (graceMs === 0) {
    return null;
  }
  return prevGrace !== null && now < prevGrace ? prevGrace : null;
}

function detectCancelReason(
  prev: TouchZoneState,
  event: TouchZoneEvent,
  activeTotalCount: number,
): TouchCancelReason {
  if (
    event.kind !== 'touchcancel' ||
    activeTotalCount !== 0 ||
    event.maxTouchPoints === undefined
  ) {
    return null;
  }

  const peak = Math.max(prev.totalCount, event.changedTouches.length);
  if (event.maxTouchPoints <= 5 && peak >= 5) {
    return 'ios-touch-limit';
  }
  if (event.maxTouchPoints > 5 && peak >= 3) {
    return 'android-system-gesture';
  }
  return null;
}

export function applyTouchEvent(prev: TouchZoneState, event: TouchZoneEvent): TouchZoneState {
  const active = evaluateActiveTouches(
    event.touches,
    event.bounds,
    event.ignoredIds,
    event.phase,
  );
  const changedSides =
    event.kind === 'touchend' || event.kind === 'touchcancel'
      ? getChangedSides(event)
      : { left: false, right: false };
  const graceMs = getCancelGraceMsForPhase(event.phase);

  const leftGraceUntilMs = resolveSideGrace(
    active.leftActive,
    prev.leftGraceUntilMs,
    changedSides.left,
    event.kind,
    graceMs,
    event.now,
  );
  const rightGraceUntilMs = resolveSideGrace(
    active.rightActive,
    prev.rightGraceUntilMs,
    changedSides.right,
    event.kind,
    graceMs,
    event.now,
  );

  return {
    rawLeftActive: active.leftActive,
    rawRightActive: active.rightActive,
    leftCount: active.leftCount,
    rightCount: active.rightCount,
    totalCount: active.totalCount,
    leftGraceUntilMs,
    rightGraceUntilMs,
    cancelReason: detectCancelReason(prev, event, active.totalCount),
  };
}

export function clearGraceTimersOnPhaseChange(
  state: TouchZoneState,
  nextPhase: TimerPhase,
): TouchZoneState {
  if (nextPhase !== 'READY' && nextPhase !== 'STOPPED') {
    return state;
  }
  if (state.leftGraceUntilMs === null && state.rightGraceUntilMs === null) {
    return state;
  }
  return {
    ...state,
    leftGraceUntilMs: null,
    rightGraceUntilMs: null,
  };
}

export function resolveEffectiveTouchZones(
  state: TouchZoneState,
  phase: TimerPhase,
  now: number,
): EffectiveTouchZones {
  const graceAllowed = getCancelGraceMsForPhase(phase) > 0;
  const leftGraceActive =
    graceAllowed && state.leftGraceUntilMs !== null && now < state.leftGraceUntilMs;
  const rightGraceActive =
    graceAllowed && state.rightGraceUntilMs !== null && now < state.rightGraceUntilMs;

  return {
    leftActive: state.rawLeftActive || leftGraceActive,
    rightActive: state.rawRightActive || rightGraceActive,
    rawLeftActive: state.rawLeftActive,
    rawRightActive: state.rawRightActive,
    leftCount: state.leftCount,
    rightCount: state.rightCount,
    totalCount: state.totalCount,
    leftInGraceOnly: !state.rawLeftActive && leftGraceActive,
    rightInGraceOnly: !state.rawRightActive && rightGraceActive,
  };
}

export function getNextGraceExpiryMs(
  state: TouchZoneState,
  phase: TimerPhase,
  now: number,
): number | null {
  if (getCancelGraceMsForPhase(phase) <= 0) {
    return null;
  }

  let earliest: number | null = null;
  if (!state.rawLeftActive && state.leftGraceUntilMs !== null && now < state.leftGraceUntilMs) {
    earliest = state.leftGraceUntilMs;
  }
  if (!state.rawRightActive && state.rightGraceUntilMs !== null && now < state.rightGraceUntilMs) {
    earliest =
      earliest === null ? state.rightGraceUntilMs : Math.min(earliest, state.rightGraceUntilMs);
  }
  return earliest;
}
