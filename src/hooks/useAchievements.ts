import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createAchievementId,
  createEmptyAchievements,
  type Ao5ContestResult,
  type SolveSource,
  type StoredSolve,
  type UserAchievements,
} from '../engine/achievements';
import {
  saveUserAo5Contest,
  saveUserSolve,
  subscribeUserAchievements,
} from '../services/achievementsStore';
import { isFirebaseConfigured } from '../services/firebase';

export interface RecordSolveInput {
  timeMs: number;
  scramble: string;
  completedAt: number;
  source: SolveSource;
}

export interface UseAchievementsResult {
  achievements: UserAchievements;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  recordSolve: (input: RecordSolveInput) => Promise<boolean>;
  recordAo5Contest: (contest: Ao5ContestResult) => Promise<boolean>;
}

/**
 * Cloud-only hook for reading and updating the authenticated user's achievements in Firestore.
 * When signed out (`uid === null`), resets to empty state without local persistence.
 */
export function useAchievements(uid: string | null): UseAchievementsResult {
  const [achievements, setAchievements] = useState<UserAchievements>(createEmptyAchievements);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [pendingSaves, setPendingSaves] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const uidRef = useRef<string | null>(uid);
  uidRef.current = uid;

  useEffect(() => {
    if (!uid || !isFirebaseConfigured) {
      setAchievements(createEmptyAchievements());
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    const unsubscribe = subscribeUserAchievements(
      uid,
      (next) => {
        setAchievements(next);
        setIsLoading(false);
      },
      () => {
        setError('Không thể tải dữ liệu Thành tích từ Firestore. Kiểm tra quyền truy cập hoặc mạng.');
        setIsLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [uid]);

  const recordSolve = useCallback(async (input: RecordSolveInput): Promise<boolean> => {
    const activeUid = uidRef.current;
    if (!activeUid || !isFirebaseConfigured) {
      return false;
    }

    const solve: StoredSolve = {
      id: createAchievementId('solve'),
      timeMs: input.timeMs,
      scramble: input.scramble,
      completedAt: input.completedAt,
      source: input.source,
    };

    setPendingSaves((count) => count + 1);
    setError(null);

    try {
      await saveUserSolve(activeUid, solve);
      return true;
    } catch {
      setError('Không thể lưu lượt giải lên đám mây.');
      return false;
    } finally {
      setPendingSaves((count) => Math.max(0, count - 1));
    }
  }, []);

  const recordAo5Contest = useCallback(async (contest: Ao5ContestResult): Promise<boolean> => {
    const activeUid = uidRef.current;
    if (!activeUid || !isFirebaseConfigured) {
      return false;
    }

    setPendingSaves((count) => count + 1);
    setError(null);

    try {
      await saveUserAo5Contest(activeUid, contest);
      return true;
    } catch {
      setError('Không thể lưu kết quả thi đấu Ao5 lên đám mây.');
      return false;
    } finally {
      setPendingSaves((count) => Math.max(0, count - 1));
    }
  }, []);

  return {
    achievements,
    isLoading,
    isSaving: pendingSaves > 0,
    error,
    recordSolve,
    recordAo5Contest,
  };
}
