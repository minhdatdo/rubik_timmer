import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefCallback } from 'react';
import type {
  SolveResult,
  TimerEffect,
  TimerInput,
  TimerPhase,
  TimerState,
} from '../engine/timerEngine';
import { createInitialTimerState, stepTimer } from '../engine/timerEngine';
import {
  applyTouchEvent,
  clearGraceTimersOnPhaseChange,
  createInitialTouchZoneState,
  getNextGraceExpiryMs,
  resolveEffectiveTouchZones,
  type TouchCancelReason,
  type TouchPoint,
  type TouchZoneEventKind,
  type TouchZoneState,
} from '../engine/touchZones';
import { createSoundController, type SoundController } from '../services/audio';
import { createScrambleQueue, type ScrambleQueue } from '../services/scramble';

type PadSide = 'left' | 'right';

const LEFT_KEY_CODES = new Set(['KeyF', 'ShiftLeft']);
const RIGHT_KEY_CODES = new Set(['KeyJ', 'ShiftRight']);
const INTERACTIVE_NO_PAD_SELECTOR = 'button, [data-no-pad]';
const TOUCH_HINT_DURATION_MS = 4000;
const IOS_TOUCH_LIMIT_HINT =
  'iPhone chỉ hỗ trợ tối đa 5 ngón cùng lúc — hãy đặt 2 ngón mỗi bên';
const ANDROID_SYSTEM_GESTURE_HINT =
  'Cử chỉ 3 ngón của điện thoại vừa chặn cảm ứng — tắt chụp màn hình 3 ngón trong Cài đặt nếu muốn đặt cả bàn tay';

function toTouchPoints(list: TouchList): TouchPoint[] {
  const points: TouchPoint[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list.item(i);
    if (item) {
      points.push({ identifier: item.identifier, clientX: item.clientX });
    }
  }
  return points;
}

function isInteractiveNoPadTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(INTERACTIVE_NO_PAD_SELECTOR) !== null;
}

function supportsNativeTouchEvents(): boolean {
  return typeof window !== 'undefined' && 'ontouchstart' in window;
}

function getMaxTouchPoints(): number {
  return typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0;
}

function isDebugTouchEnabled(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return new URLSearchParams(window.location.search).get('debugTouch') === '1';
}

function getTouchHintMessage(reason: TouchCancelReason): string | null {
  if (reason === 'ios-touch-limit') {
    return IOS_TOUCH_LIMIT_HINT;
  }
  if (reason === 'android-system-gesture') {
    return ANDROID_SYSTEM_GESTURE_HINT;
  }
  return null;
}

function getTouchBounds(element: HTMLElement): { left: number; width: number } {
  const rect = element.getBoundingClientRect();
  if (rect.width > 0) {
    return { left: rect.left, width: rect.width };
  }
  return { left: 0, width: window.innerWidth || 1 };
}

function pruneIgnoredTouchIds(
  ignoredIds: Set<number>,
  changedTouches: TouchList,
  activeTouches: TouchList,
): void {
  for (let i = 0; i < changedTouches.length; i += 1) {
    const touch = changedTouches.item(i);
    if (touch) {
      ignoredIds.delete(touch.identifier);
    }
  }
  if (ignoredIds.size === 0) {
    return;
  }
  const activeIds = new Set<number>();
  for (let i = 0; i < activeTouches.length; i += 1) {
    const touch = activeTouches.item(i);
    if (touch) {
      activeIds.add(touch.identifier);
    }
  }
  for (const id of ignoredIds) {
    if (!activeIds.has(id)) {
      ignoredIds.delete(id);
    }
  }
}

export interface HandPadPointerHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerLeave: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

export interface UseStackmatTimerOptions {
  enabled: boolean;
  isPortrait: boolean;
  onSolveComplete?: (solve: SolveResult) => void;
}

export interface TouchDebugInfo {
  maxTouchPoints: number;
  touchesLength: number;
  leftCount: number;
  rightCount: number;
  lastEvent: TouchZoneEventKind | 'none';
  phase: TimerPhase;
}

export interface UseStackmatTimerResult {
  timerState: TimerState;
  scramble: string;
  isScrambleLoading: boolean;
  isMuted: boolean;
  touchHint: string | null;
  touchDebug: TouchDebugInfo | null;
  touchContainerRef: RefCallback<HTMLDivElement>;
  leftPadHandlers: HandPadPointerHandlers;
  rightPadHandlers: HandPadPointerHandlers;
  nextSolve: () => void;
  refreshScramble: () => Promise<void>;
  toggleMute: () => void;
  unlockAudio: () => void;
  resetOnExit: () => void;
}

/**
 * Connects the pure Stackmat timer FSM to full-screen 50/50 native touch events,
 * mouse/pen pointer fallbacks, symmetric keyboard shortcuts, requestAnimationFrame ticking,
 * audio/haptics, and the prefetched 3x3 scramble queue.
 */
export function useStackmatTimer({
  enabled,
  isPortrait,
  onSolveComplete,
}: UseStackmatTimerOptions): UseStackmatTimerResult {
  const [timerState, setTimerState] = useState<TimerState>(createInitialTimerState);
  const [scramble, setScramble] = useState<string>('');
  const [isScrambleLoading, setIsScrambleLoading] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [touchContainerEl, setTouchContainerEl] = useState<HTMLDivElement | null>(null);
  const touchContainerRef: RefCallback<HTMLDivElement> = useCallback(
    (node: HTMLDivElement | null) => {
      setTouchContainerEl(node);
    },
    [],
  );

  const debugTouchEnabledRef = useRef<boolean | null>(null);
  if (debugTouchEnabledRef.current === null) {
    debugTouchEnabledRef.current = isDebugTouchEnabled();
  }
  const [touchHint, setTouchHint] = useState<string | null>(null);
  const [touchDebug, setTouchDebug] = useState<TouchDebugInfo | null>(() =>
    debugTouchEnabledRef.current
      ? {
          maxTouchPoints: getMaxTouchPoints(),
          touchesLength: 0,
          leftCount: 0,
          rightCount: 0,
          lastEvent: 'none',
          phase: 'IDLE',
        }
      : null,
  );
  const touchHintTimeoutRef = useRef<number | null>(null);
  const lastTouchEventRef = useRef<TouchZoneEventKind | 'none'>('none');
  const lastTouchesLengthRef = useRef<number>(0);

  const timerStateRef = useRef<TimerState>(timerState);
  const onSolveCompleteRef = useRef(onSolveComplete);
  onSolveCompleteRef.current = onSolveComplete;
  const scrambleRef = useRef<string>(scramble);
  const scrambleRequestIdRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);

  const touchZoneStateRef = useRef<TouchZoneState>(createInitialTouchZoneState());
  const ignoredTouchIdsRef = useRef<Set<number>>(new Set());
  const graceTimeoutRef = useRef<number | null>(null);

  const leftPointersRef = useRef<Set<number>>(new Set());
  const rightPointersRef = useRef<Set<number>>(new Set());
  const leftKeysRef = useRef<Set<string>>(new Set());
  const rightKeysRef = useRef<Set<string>>(new Set());

  const soundRef = useRef<SoundController | null>(null);
  if (soundRef.current === null) {
    soundRef.current = createSoundController();
  }

  const scrambleQueueRef = useRef<ScrambleQueue | null>(null);
  if (scrambleQueueRef.current === null) {
    scrambleQueueRef.current = createScrambleQueue();
  }

  const clearGraceTimeout = useCallback(() => {
    if (graceTimeoutRef.current !== null) {
      window.clearTimeout(graceTimeoutRef.current);
      graceTimeoutRef.current = null;
    }
  }, []);

  const clearTouchHint = useCallback(() => {
    if (touchHintTimeoutRef.current !== null) {
      window.clearTimeout(touchHintTimeoutRef.current);
      touchHintTimeoutRef.current = null;
    }
    setTouchHint(null);
  }, []);

  const showTouchHint = useCallback((reason: TouchCancelReason) => {
    const message = getTouchHintMessage(reason);
    if (message === null) {
      return;
    }
    if (touchHintTimeoutRef.current !== null) {
      window.clearTimeout(touchHintTimeoutRef.current);
    }
    setTouchHint(message);
    touchHintTimeoutRef.current = window.setTimeout(() => {
      touchHintTimeoutRef.current = null;
      setTouchHint(null);
    }, TOUCH_HINT_DURATION_MS);
  }, []);

  const updateTouchDebug = useCallback(
    (lastEvent?: TouchZoneEventKind, touchesLength?: number) => {
      if (!debugTouchEnabledRef.current) {
        return;
      }
      if (lastEvent !== undefined) {
        lastTouchEventRef.current = lastEvent;
      }
      if (touchesLength !== undefined) {
        lastTouchesLengthRef.current = touchesLength;
      }
      const zones = touchZoneStateRef.current;
      setTouchDebug({
        maxTouchPoints: getMaxTouchPoints(),
        touchesLength: lastTouchesLengthRef.current,
        leftCount: zones.leftCount,
        rightCount: zones.rightCount,
        lastEvent: lastTouchEventRef.current,
        phase: timerStateRef.current.phase,
      });
    },
    [],
  );

  const loadScrambleFrom = useCallback((loader: (queue: ScrambleQueue) => Promise<string>) => {
    const queue = scrambleQueueRef.current;
    if (!queue) {
      return Promise.resolve();
    }

    const requestId = ++scrambleRequestIdRef.current;
    setIsScrambleLoading(true);

    return loader(queue)
      .then((nextScramble) => {
        if (!mountedRef.current || requestId !== scrambleRequestIdRef.current) {
          return;
        }
        scrambleRef.current = nextScramble;
        setScramble(nextScramble);
        setIsScrambleLoading(false);
      })
      .catch(() => {
        if (!mountedRef.current || requestId !== scrambleRequestIdRef.current) {
          return;
        }
        setIsScrambleLoading(false);
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!scrambleQueueRef.current) {
      scrambleQueueRef.current = createScrambleQueue();
    }

    void loadScrambleFrom((queue) => queue.getInitialScramble());

    return () => {
      mountedRef.current = false;
      clearGraceTimeout();
      if (touchHintTimeoutRef.current !== null) {
        window.clearTimeout(touchHintTimeoutRef.current);
        touchHintTimeoutRef.current = null;
      }
      scrambleQueueRef.current?.dispose();
      scrambleQueueRef.current = null;
    };
  }, [loadScrambleFrom, clearGraceTimeout]);

  const runEffects = useCallback(
    (effects: TimerEffect[]) => {
      const sound = soundRef.current;
      for (const effect of effects) {
        switch (effect.type) {
          case 'SOUND_TOUCH':
            sound?.playTouch();
            break;
          case 'SOUND_READY':
            sound?.playReady();
            sound?.vibrateReady();
            break;
          case 'SOUND_STOP':
            sound?.playStop();
            sound?.vibrateStop();
            break;
          case 'ADVANCE_SCRAMBLE':
            void loadScrambleFrom((queue) => queue.consumeAndPrefetch());
            break;
        }
      }
    },
    [loadScrambleFrom],
  );

  const computeInputSnapshot = useCallback((now: number) => {
    const phase = timerStateRef.current.phase;
    const touchZones = resolveEffectiveTouchZones(touchZoneStateRef.current, phase, now);
    const nonTouchLeftActive = leftPointersRef.current.size > 0 || leftKeysRef.current.size > 0;
    const nonTouchRightActive = rightPointersRef.current.size > 0 || rightKeysRef.current.size > 0;

    return {
      leftActive: touchZones.leftActive || nonTouchLeftActive,
      rightActive: touchZones.rightActive || nonTouchRightActive,
      allowReadyPromotion:
        (touchZones.rawLeftActive || nonTouchLeftActive) &&
        (touchZones.rawRightActive || nonTouchRightActive),
    };
  }, []);

  const syncInputStateRef = useRef<(now: number) => void>(() => {});

  const scheduleGraceExpiry = useCallback(
    (now: number) => {
      clearGraceTimeout();
      const nextExpiry = getNextGraceExpiryMs(
        touchZoneStateRef.current,
        timerStateRef.current.phase,
        now,
      );
      if (nextExpiry === null) {
        return;
      }

      const delayMs = Math.max(0, Math.ceil(nextExpiry - now));
      graceTimeoutRef.current = window.setTimeout(() => {
        graceTimeoutRef.current = null;
        syncInputStateRef.current(performance.now());
      }, delayMs);
    },
    [clearGraceTimeout],
  );

  const dispatchTimer = useCallback(
    (input: TimerInput): TimerState => {
      const prevState = timerStateRef.current;
      const { state: nextState, effects } = stepTimer(prevState, input);

      if (nextState !== prevState) {
        timerStateRef.current = nextState;
        if (nextState.phase !== prevState.phase) {
          touchZoneStateRef.current = clearGraceTimersOnPhaseChange(
            touchZoneStateRef.current,
            nextState.phase,
          );
          if (
            nextState.phase === 'READY' ||
            (nextState.phase === 'HOLDING' &&
              touchZoneStateRef.current.rawLeftActive &&
              touchZoneStateRef.current.rawRightActive)
          ) {
            clearTouchHint();
          }
          scheduleGraceExpiry(input.type === 'NEXT_SOLVE' ? performance.now() : input.now);
          updateTouchDebug();
        }
        setTimerState(nextState);
        if (prevState.phase === 'RUNNING' && nextState.phase === 'STOPPED' && nextState.lastSolve) {
          onSolveCompleteRef.current?.({
            timeMs: nextState.lastSolve.timeMs,
            scramble: nextState.lastSolve.scramble,
            completedAt: Date.now(),
          });
        }
      }

      if (effects.length > 0) {
        runEffects(effects);
      }
      return nextState;
    },
    [clearTouchHint, runEffects, scheduleGraceExpiry, updateTouchDebug],
  );

  const syncInputState = useCallback(
    (now: number) => {
      const snapshot = computeInputSnapshot(now);
      const prev = timerStateRef.current;

      if (snapshot.leftActive !== prev.leftActive || snapshot.rightActive !== prev.rightActive) {
        dispatchTimer({
          type: 'INPUT_CHANGE',
          leftActive: snapshot.leftActive,
          rightActive: snapshot.rightActive,
          now,
          scramble: scrambleRef.current,
          allowReadyPromotion: snapshot.allowReadyPromotion,
        });
      }

      scheduleGraceExpiry(now);
    },
    [computeInputSnapshot, dispatchTimer, scheduleGraceExpiry],
  );

  syncInputStateRef.current = syncInputState;

  const clearAllInputs = useCallback(() => {
    clearGraceTimeout();
    touchZoneStateRef.current = createInitialTouchZoneState();
    ignoredTouchIdsRef.current.clear();
    leftPointersRef.current.clear();
    rightPointersRef.current.clear();
    leftKeysRef.current.clear();
    rightKeysRef.current.clear();
    syncInputState(performance.now());
  }, [clearGraceTimeout, syncInputState]);

  const inputInteractive = enabled && !isPortrait;

  useEffect(() => {
    if (!inputInteractive) {
      clearAllInputs();
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (LEFT_KEY_CODES.has(event.code)) {
        event.preventDefault();
        leftKeysRef.current.add(event.code);
        syncInputState(performance.now());
        return;
      }

      if (RIGHT_KEY_CODES.has(event.code)) {
        event.preventDefault();
        rightKeysRef.current.add(event.code);
        syncInputState(performance.now());
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      let changed = false;
      if (leftKeysRef.current.delete(event.code)) {
        changed = true;
      }
      if (rightKeysRef.current.delete(event.code)) {
        changed = true;
      }
      if (changed) {
        syncInputState(performance.now());
      }
    };

    const handleBlur = () => {
      clearAllInputs();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearAllInputs();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const touchEl = touchContainerEl;

    const processTouchEvent = (kind: TouchZoneEventKind, event: TouchEvent) => {
      if (!touchEl) {
        return;
      }

      const now = performance.now();
      const phase = timerStateRef.current.phase;
      const isMultiTouchPalm = event.touches.length >= 2;

      if (kind === 'touchstart') {
        let hasPadTouch = phase === 'RUNNING' || isMultiTouchPalm;

        if (isMultiTouchPalm || phase === 'RUNNING') {
          // Multi-touch palm placement or stop slap must never be ignored or click buttons.
          ignoredTouchIdsRef.current.clear();
        } else {
          for (let i = 0; i < event.changedTouches.length; i += 1) {
            const touch = event.changedTouches.item(i);
            if (!touch) {
              continue;
            }

            const touchTarget = touch.target ?? event.target;
            if (isInteractiveNoPadTarget(touchTarget)) {
              ignoredTouchIdsRef.current.add(touch.identifier);
              continue;
            }

            hasPadTouch = true;
          }
        }

        if (hasPadTouch && event.cancelable) {
          event.preventDefault();
        }
      } else if (kind === 'touchmove') {
        if (isMultiTouchPalm || phase === 'RUNNING') {
          ignoredTouchIdsRef.current.clear();
        }
        let shouldPrevent = phase === 'RUNNING' || isMultiTouchPalm;
        if (!shouldPrevent) {
          for (let i = 0; i < event.touches.length; i += 1) {
            const touch = event.touches.item(i);
            if (touch && !ignoredTouchIdsRef.current.has(touch.identifier)) {
              shouldPrevent = true;
              break;
            }
          }
        }
        if (shouldPrevent && event.cancelable) {
          event.preventDefault();
        }
      }

      const bounds = getTouchBounds(touchEl);
      const nextTouchZoneState = applyTouchEvent(touchZoneStateRef.current, {
        kind,
        touches: toTouchPoints(event.touches),
        changedTouches: toTouchPoints(event.changedTouches),
        bounds,
        phase,
        now,
        ignoredIds: ignoredTouchIdsRef.current,
        maxTouchPoints: getMaxTouchPoints(),
      });
      touchZoneStateRef.current = nextTouchZoneState;

      if (nextTouchZoneState.cancelReason !== null) {
        showTouchHint(nextTouchZoneState.cancelReason);
      }

      if (kind === 'touchend' || kind === 'touchcancel') {
        pruneIgnoredTouchIds(ignoredTouchIdsRef.current, event.changedTouches, event.touches);
      }

      syncInputState(now);
      updateTouchDebug(kind, event.touches.length);
    };

    const handleTouchStart = (event: TouchEvent) => processTouchEvent('touchstart', event);
    const handleTouchMove = (event: TouchEvent) => processTouchEvent('touchmove', event);
    const handleTouchEnd = (event: TouchEvent) => processTouchEvent('touchend', event);
    const handleTouchCancel = (event: TouchEvent) => processTouchEvent('touchcancel', event);
    const handleGesture = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
      }
    };

    if (touchEl) {
      touchEl.addEventListener('touchstart', handleTouchStart, { passive: false });
      touchEl.addEventListener('touchmove', handleTouchMove, { passive: false });
      touchEl.addEventListener('touchend', handleTouchEnd);
      touchEl.addEventListener('touchcancel', handleTouchCancel);
      touchEl.addEventListener('gesturestart', handleGesture, { passive: false });
      touchEl.addEventListener('gesturechange', handleGesture, { passive: false });
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (touchEl) {
        touchEl.removeEventListener('touchstart', handleTouchStart);
        touchEl.removeEventListener('touchmove', handleTouchMove);
        touchEl.removeEventListener('touchend', handleTouchEnd);
        touchEl.removeEventListener('touchcancel', handleTouchCancel);
        touchEl.removeEventListener('gesturestart', handleGesture);
        touchEl.removeEventListener('gesturechange', handleGesture);
      }
      clearAllInputs();
    };
  }, [inputInteractive, touchContainerEl, clearAllInputs, showTouchHint, syncInputState, updateTouchDebug]);

  const shouldRunAnimationLoop =
    inputInteractive && (timerState.phase === 'HOLDING' || timerState.phase === 'RUNNING');

  useEffect(() => {
    if (!shouldRunAnimationLoop) {
      return;
    }

    let frameId = 0;

    const tick = () => {
      const now = performance.now();
      const snapshot = computeInputSnapshot(now);
      const prev = timerStateRef.current;

      const next =
        snapshot.leftActive !== prev.leftActive || snapshot.rightActive !== prev.rightActive
          ? dispatchTimer({
              type: 'INPUT_CHANGE',
              leftActive: snapshot.leftActive,
              rightActive: snapshot.rightActive,
              now,
              scramble: scrambleRef.current,
              allowReadyPromotion: snapshot.allowReadyPromotion,
            })
          : dispatchTimer({
              type: 'TICK',
              now,
              scramble: scrambleRef.current,
              allowReadyPromotion: snapshot.allowReadyPromotion,
            });

      if (next.phase === 'HOLDING' || next.phase === 'RUNNING') {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [shouldRunAnimationLoop, computeInputSnapshot, dispatchTimer]);

  const createPadHandlers = useCallback(
    (side: PadSide): HandPadPointerHandlers => {
      const getPointerSet = () =>
        side === 'left' ? leftPointersRef.current : rightPointersRef.current;

      const releasePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'touch' && supportsNativeTouchEvents()) {
          return;
        }
        const pointers = getPointerSet();
        if (!pointers.delete(event.pointerId)) {
          return;
        }
        syncInputState(performance.now());
      };

      return {
        onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
          if (!inputInteractive || (event.pointerType === 'touch' && supportsNativeTouchEvents())) {
            return;
          }
          if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
          }
          event.preventDefault();
          // Intentionally avoid setPointerCapture so onPointerLeave releases when sliding off.
          getPointerSet().add(event.pointerId);
          syncInputState(performance.now());
        },
        onPointerUp: releasePointer,
        onPointerCancel: releasePointer,
        onPointerLeave: releasePointer,
      };
    },
    [inputInteractive, syncInputState],
  );

  const leftPadHandlers = useMemo(() => createPadHandlers('left'), [createPadHandlers]);
  const rightPadHandlers = useMemo(() => createPadHandlers('right'), [createPadHandlers]);

  const nextSolve = useCallback(() => {
    dispatchTimer({ type: 'NEXT_SOLVE' });
  }, [dispatchTimer]);

  const refreshScramble = useCallback(async () => {
    if (timerStateRef.current.phase === 'RUNNING') {
      return;
    }
    await loadScrambleFrom((queue) => queue.refreshCurrent());
  }, [loadScrambleFrom]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const unlockAudio = useCallback(() => {
    void soundRef.current?.unlock();
  }, []);

  const resetOnExit = useCallback(() => {
    clearGraceTimeout();
    clearTouchHint();
    touchZoneStateRef.current = createInitialTouchZoneState();
    ignoredTouchIdsRef.current.clear();
    leftPointersRef.current.clear();
    rightPointersRef.current.clear();
    leftKeysRef.current.clear();
    rightKeysRef.current.clear();
    const initial = createInitialTimerState();
    timerStateRef.current = initial;
    setTimerState(initial);
    updateTouchDebug(undefined, 0);
  }, [clearGraceTimeout, clearTouchHint, updateTouchDebug]);

  return {
    timerState,
    scramble,
    isScrambleLoading,
    isMuted,
    touchHint,
    touchDebug,
    touchContainerRef,
    leftPadHandlers,
    rightPadHandlers,
    nextSolve,
    refreshScramble,
    toggleMute,
    unlockAudio,
    resetOnExit,
  };
}
