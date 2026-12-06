import { useCallback, useEffect, useState } from 'react';

type ScreenOrientationWithLock = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
};

const PORTRAIT_MEDIA_QUERY = '(orientation: portrait)';

function detectPortrait(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(PORTRAIT_MEDIA_QUERY).matches;
  }

  return window.innerHeight > window.innerWidth;
}

export interface UseOrientationResult {
  isPortrait: boolean;
  enterLandscapeTimerMode: () => Promise<void>;
  exitTimerMode: () => Promise<void>;
}

/**
 * Tracks viewport orientation (portrait vs landscape) and provides safe
 * fullscreen + landscape orientation lock helpers for the timer screen.
 */
export function useOrientation(): UseOrientationResult {
  const [isPortrait, setIsPortrait] = useState<boolean>(detectPortrait);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(PORTRAIT_MEDIA_QUERY)
        : null;

    const updateOrientation = () => {
      setIsPortrait(mediaQuery ? mediaQuery.matches : window.innerHeight > window.innerWidth);
    };

    updateOrientation();

    mediaQuery?.addEventListener('change', updateOrientation);
    window.addEventListener('resize', updateOrientation);

    return () => {
      mediaQuery?.removeEventListener('change', updateOrientation);
      window.removeEventListener('resize', updateOrientation);
    };
  }, []);

  const enterLandscapeTimerMode = useCallback(async () => {
    try {
      if (
        typeof document !== 'undefined' &&
        !document.fullscreenElement &&
        document.documentElement.requestFullscreen
      ) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection (e.g., unsupported browser or iOS Safari).
    }

    try {
      const orientation = (typeof screen !== 'undefined'
        ? screen.orientation
        : undefined) as ScreenOrientationWithLock | undefined;
      await orientation?.lock?.('landscape');
    } catch {
      // Ignore orientation lock rejection on desktop or restricted mobile browsers.
    }
  }, []);

  const exitTimerMode = useCallback(async () => {
    try {
      const orientation = (typeof screen !== 'undefined'
        ? screen.orientation
        : undefined) as ScreenOrientationWithLock | undefined;
      orientation?.unlock?.();
    } catch {
      // Ignore unlock errors on unsupported browsers.
    }

    try {
      if (
        typeof document !== 'undefined' &&
        document.fullscreenElement &&
        document.exitFullscreen
      ) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exitFullscreen errors.
    }
  }, []);

  return {
    isPortrait,
    enterLandscapeTimerMode,
    exitTimerMode,
  };
}
