import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AchievementsScreen } from './components/AchievementsScreen';
import { Ao5ContestScreen } from './components/Ao5ContestScreen';
import { LandingScreen } from './components/LandingScreen';
import type { SolveSaveStatus } from './components/ResultBanner';
import { RotateOverlay } from './components/RotateOverlay';
import { TimerScreen } from './components/TimerScreen';
import {
  AO5_SIZE,
  calculateWcaAo5,
  createAchievementId,
  type Ao5ContestResult,
  type StoredSolve,
} from './engine/achievements';
import type { SolveResult } from './engine/timerEngine';
import { useAchievements } from './hooks/useAchievements';
import { useAuth } from './hooks/useAuth';
import { useOrientation } from './hooks/useOrientation';
import { useStackmatTimer } from './hooks/useStackmatTimer';

type Screen = 'landing' | 'timer' | 'ao5' | 'achievements';

interface ScreenHistoryState {
  screen: Screen;
}

const TIMER_PATH = '/timer';
const AO5_PATH = '/ao5';
const ACHIEVEMENTS_PATH = '/achievements';

function getScreenFromPath(pathname: string): Screen {
  if (pathname === TIMER_PATH) {
    return 'timer';
  }
  if (pathname === AO5_PATH) {
    return 'ao5';
  }
  if (pathname === ACHIEVEMENTS_PATH) {
    return 'achievements';
  }
  return 'landing';
}

function getPathForScreen(screen: Screen): string {
  switch (screen) {
    case 'timer':
      return TIMER_PATH;
    case 'ao5':
      return AO5_PATH;
    case 'achievements':
      return ACHIEVEMENTS_PATH;
    case 'landing':
      return '/';
  }
}

function buildScreenUrl(screen: Screen): string {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  return `${getPathForScreen(screen)}${search}`;
}

function isLandscapeTimerScreen(screen: Screen): boolean {
  return screen === 'timer' || screen === 'ao5';
}

/**
 * Root application coordinating LandingScreen, TimerScreen, Ao5ContestScreen,
 * AchievementsScreen, landscape orientation guard, and Firebase auth/sync.
 */
export function App() {
  const [screen, setScreen] = useState<Screen>(() =>
    typeof window !== 'undefined' ? getScreenFromPath(window.location.pathname) : 'landing',
  );
  const screenRef = useRef<Screen>(screen);
  screenRef.current = screen;

  const { isPortrait, enterLandscapeTimerMode, exitTimerMode } = useOrientation();
  const {
    user,
    isAuthLoading,
    isSigningIn,
    isFirebaseConfigured,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
  } = useAuth();
  const {
    achievements,
    isLoading: isAchievementsLoading,
    error: achievementsError,
    recordSolve,
    recordAo5Contest,
  } = useAchievements(user?.uid ?? null);

  const [saveStatus, setSaveStatus] = useState<SolveSaveStatus>('idle');
  const [contestSolves, setContestSolves] = useState<StoredSolve[]>([]);
  const [contestResult, setContestResult] = useState<Ao5ContestResult | null>(null);
  const contestSolvesRef = useRef<StoredSolve[]>(contestSolves);
  contestSolvesRef.current = contestSolves;

  const userRef = useRef(user);
  userRef.current = user;

  const handleSolveComplete = useCallback(
    (solve: SolveResult) => {
      const activeScreen = screenRef.current;
      const signedInUser = userRef.current;

      if (activeScreen === 'timer') {
        if (!signedInUser) {
          setSaveStatus('guest');
          return;
        }
        setSaveStatus('saving');
        void recordSolve({
          timeMs: solve.timeMs,
          scramble: solve.scramble,
          completedAt: solve.completedAt,
          source: 'timer',
        }).then((ok) => {
          setSaveStatus(ok ? 'saved' : 'error');
        });
        return;
      }

      if (activeScreen === 'ao5') {
        const storedSolve: StoredSolve = {
          id: createAchievementId('ao5solve'),
          timeMs: solve.timeMs,
          scramble: solve.scramble,
          completedAt: solve.completedAt,
          source: 'ao5',
        };
        const nextSolves = [...contestSolvesRef.current, storedSolve].slice(0, AO5_SIZE);
        contestSolvesRef.current = nextSolves;
        setContestSolves(nextSolves);

        if (nextSolves.length >= AO5_SIZE) {
          const calc = calculateWcaAo5(nextSolves);
          if (calc) {
            const finalContest: Ao5ContestResult = {
              id: createAchievementId('ao5'),
              ...calc,
              solves: nextSolves,
              completedAt: solve.completedAt,
            };
            setContestResult(finalContest);

            if (!signedInUser) {
              setSaveStatus('guest');
            } else {
              setSaveStatus('saving');
              void recordAo5Contest(finalContest).then((ok) => {
                setSaveStatus(ok ? 'saved' : 'error');
              });
            }
          }
          return;
        }

        if (!signedInUser) {
          setSaveStatus('guest');
        } else {
          setSaveStatus('saving');
          void recordSolve({
            timeMs: solve.timeMs,
            scramble: solve.scramble,
            completedAt: solve.completedAt,
            source: 'ao5',
          }).then((ok) => {
            setSaveStatus(ok ? 'saved' : 'error');
          });
        }
      }
    },
    [recordAo5Contest, recordSolve],
  );

  const timerEnabled =
    screen === 'timer' || (screen === 'ao5' && contestResult === null);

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
    enabled: timerEnabled,
    isPortrait,
    onSolveComplete: handleSolveComplete,
  });

  const navigateTo = useCallback(
    (nextScreen: Screen) => {
      const currentScreen = screenRef.current;

      if (isLandscapeTimerScreen(currentScreen) && !isLandscapeTimerScreen(nextScreen)) {
        resetOnExit();
        void exitTimerMode();
      } else if (isLandscapeTimerScreen(nextScreen)) {
        unlockAudio();
        void enterLandscapeTimerMode();
      }

      if (nextScreen === 'ao5' && currentScreen !== 'ao5') {
        contestSolvesRef.current = [];
        setContestSolves([]);
        setContestResult(null);
      }

      setSaveStatus('idle');
      setScreen(nextScreen);

      if (typeof window !== 'undefined') {
        const targetPath = getPathForScreen(nextScreen);
        if (window.location.pathname !== targetPath) {
          window.history.pushState(
            { screen: nextScreen } satisfies ScreenHistoryState,
            '',
            buildScreenUrl(nextScreen),
          );
        }
      }
    },
    [enterLandscapeTimerMode, exitTimerMode, resetOnExit, unlockAudio],
  );

  const handleBackHome = useCallback(() => {
    resetOnExit();
    void exitTimerMode();
    contestSolvesRef.current = [];
    setContestSolves([]);
    setContestResult(null);
    setSaveStatus('idle');
    setScreen('landing');

    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState(
        { screen: 'landing' } satisfies ScreenHistoryState,
        '',
        buildScreenUrl('landing'),
      );
    }
  }, [resetOnExit, exitTimerMode]);

  const handleRestartAo5Contest = useCallback(() => {
    contestSolvesRef.current = [];
    setContestSolves([]);
    setContestResult(null);
    setSaveStatus('idle');
    if (timerState.phase === 'STOPPED') {
      nextSolve();
    } else {
      void refreshScramble();
    }
  }, [nextSolve, refreshScramble, timerState.phase]);

  useEffect(() => {
    const handlePopState = () => {
      const nextScreen = getScreenFromPath(window.location.pathname);
      if (!isLandscapeTimerScreen(nextScreen)) {
        resetOnExit();
        void exitTimerMode();
      }
      if (nextScreen !== 'ao5') {
        contestSolvesRef.current = [];
        setContestSolves([]);
        setContestResult(null);
      }
      setSaveStatus('idle');
      setScreen(nextScreen);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [resetOnExit, exitTimerMode]);

  const effectiveSaveStatus = useMemo<SolveSaveStatus>(() => {
    if (timerState.phase === 'RUNNING') {
      return 'idle';
    }
    return saveStatus;
  }, [saveStatus, timerState.phase]);

  if (screen === 'landing') {
    return (
      <LandingScreen
        user={user}
        isAuthLoading={isAuthLoading}
        isSigningIn={isSigningIn}
        isFirebaseConfigured={isFirebaseConfigured}
        authError={authError}
        onStartTimer={() => navigateTo('timer')}
        onStartAo5={() => navigateTo('ao5')}
        onOpenAchievements={() => navigateTo('achievements')}
        onSignIn={signInWithGoogle}
        onSignOut={() => {
          void signOutUser();
        }}
        onClearAuthError={clearAuthError}
      />
    );
  }

  if (screen === 'achievements') {
    return (
      <AchievementsScreen
        user={user}
        isAuthLoading={isAuthLoading}
        isSigningIn={isSigningIn}
        isFirebaseConfigured={isFirebaseConfigured}
        authError={authError}
        achievements={achievements}
        isLoading={isAchievementsLoading}
        error={achievementsError}
        onSignIn={signInWithGoogle}
        onSignOut={() => {
          void signOutUser();
        }}
        onBackHome={handleBackHome}
        onOpenTimer={() => navigateTo('timer')}
        onOpenAo5={() => navigateTo('ao5')}
      />
    );
  }

  if (screen === 'ao5') {
    return (
      <>
        <Ao5ContestScreen
          touchContainerRef={touchContainerRef}
          timerState={timerState}
          scramble={scramble}
          isScrambleLoading={isScrambleLoading}
          isMuted={isMuted}
          touchHint={touchHint}
          touchDebug={touchDebug}
          contestSolves={contestSolves}
          contestResult={contestResult}
          saveStatus={effectiveSaveStatus}
          leftPadHandlers={leftPadHandlers}
          rightPadHandlers={rightPadHandlers}
          onNextSolve={nextSolve}
          onRefreshScramble={() => {
            void refreshScramble();
          }}
          onRestartContest={handleRestartAo5Contest}
          onToggleMute={toggleMute}
          onBackHome={handleBackHome}
          onOpenAchievements={() => navigateTo('achievements')}
        />
        {isPortrait && contestResult === null && <RotateOverlay onBackHome={handleBackHome} />}
      </>
    );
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
        saveStatus={effectiveSaveStatus}
        leftPadHandlers={leftPadHandlers}
        rightPadHandlers={rightPadHandlers}
        onNextSolve={nextSolve}
        onRefreshScramble={() => {
          void refreshScramble();
        }}
        onToggleMute={toggleMute}
        onBackHome={handleBackHome}
        onOpenAchievements={() => navigateTo('achievements')}
      />
      {isPortrait && <RotateOverlay onBackHome={handleBackHome} />}
    </>
  );
}

export default App;
