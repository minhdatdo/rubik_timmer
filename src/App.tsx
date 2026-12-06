import { useCallback, useEffect, useState } from 'react';
import { LandingScreen } from './components/LandingScreen';
import { RotateOverlay } from './components/RotateOverlay';
import { TimerScreen } from './components/TimerScreen';
import { useOrientation } from './hooks/useOrientation';
import { useStackmatTimer } from './hooks/useStackmatTimer';

type Screen = 'landing' | 'timer';

interface ScreenHistoryState {
  screen: Screen;
}

const TIMER_PATH = '/timer';

function getScreenFromPath(pathname: string): Screen {
  return pathname === TIMER_PATH ? 'timer' : 'landing';
}

function buildScreenUrl(screen: Screen): string {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  return `${screen === 'timer' ? TIMER_PATH : '/'}${search}`;
}

/**
 * Root application coordinating LandingScreen, landscape orientation guard,
 * and the Stackmat TimerScreen with browser History API routing (`/` -> `/timer`).
 */
export function App() {
  const [screen, setScreen] = useState<Screen>(() =>
    typeof window !== 'undefined' ? getScreenFromPath(window.location.pathname) : 'landing',
  );
  const { isPortrait, enterLandscapeTimerMode, exitTimerMode } = useOrientation();
  const {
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
  } = useStackmatTimer({
    enabled: screen === 'timer',
    isPortrait,
  });

  const handleStart = useCallback(() => {
    unlockAudio();
    void enterLandscapeTimerMode();
    if (typeof window !== 'undefined' && window.location.pathname !== TIMER_PATH) {
      window.history.pushState({ screen: 'timer' } satisfies ScreenHistoryState, '', buildScreenUrl('timer'));
    }
    setScreen('timer');
  }, [unlockAudio, enterLandscapeTimerMode]);

  const handleBackHome = useCallback(() => {
    resetOnExit();
    void exitTimerMode();
    setScreen('landing');
    if (typeof window !== 'undefined') {
      const state = window.history.state as Partial<ScreenHistoryState> | null;
      if (state?.screen === 'timer') {
        window.history.back();
      } else if (window.location.pathname !== '/') {
        window.history.replaceState(
          { screen: 'landing' } satisfies ScreenHistoryState,
          '',
          buildScreenUrl('landing'),
        );
      }
    }
  }, [resetOnExit, exitTimerMode]);

  useEffect(() => {
    const handlePopState = () => {
      const nextScreen = getScreenFromPath(window.location.pathname);
      if (nextScreen === 'landing') {
        resetOnExit();
        void exitTimerMode();
      }
      setScreen(nextScreen);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [resetOnExit, exitTimerMode]);

  if (screen === 'landing') {
    return <LandingScreen onStart={handleStart} />;
  }

  return (
    <>
      <TimerScreen
        touchContainerRef={touchContainerRef}
        timerState={timerState}
        scramble={scramble}
        isScrambleLoading={isScrambleLoading}
        isMuted={isMuted}
        touchHint={touchHint}
        touchDebug={touchDebug}
        leftPadHandlers={leftPadHandlers}
        rightPadHandlers={rightPadHandlers}
        onNextSolve={nextSolve}
        onRefreshScramble={() => {
          void refreshScramble();
        }}
        onToggleMute={toggleMute}
        onBackHome={handleBackHome}
      />
      {isPortrait && <RotateOverlay onBackHome={handleBackHome} />}
    </>
  );
}

export default App;
