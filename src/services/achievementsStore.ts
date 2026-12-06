import {
  doc,
  onSnapshot,
  runTransaction,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  MAX_RECENT_SOLVES,
  createEmptyAchievements,
  recordAo5ContestInAchievements,
  recordSolveInAchievements,
  type Ao5ContestResult,
  type StoredSolve,
  type UserAchievements,
} from '../engine/achievements';
import { db } from './firebase';

const SUMMARY_DOC_ID = 'summary';

function getSummaryDocRef(uid: string) {
  if (!db) {
    throw new Error('Firebase Firestore chưa được cấu hình.');
  }
  return doc(db, 'users', uid, 'achievements', SUMMARY_DOC_ID);
}

function parseStoredSolve(raw: unknown): StoredSolve | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.timeMs !== 'number') {
    return null;
  }
  return {
    id: record.id,
    timeMs: record.timeMs,
    scramble: typeof record.scramble === 'string' ? record.scramble : '',
    completedAt: typeof record.completedAt === 'number' ? record.completedAt : 0,
    source: record.source === 'ao5' ? 'ao5' : 'timer',
  };
}

function parseAo5Contest(raw: unknown): Ao5ContestResult | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    typeof record.ao5Ms !== 'number' ||
    !Array.isArray(record.solves)
  ) {
    return null;
  }

  const solves = record.solves
    .map(parseStoredSolve)
    .filter((item): item is StoredSolve => item !== null);

  if (solves.length === 0) {
    return null;
  }

  return {
    id: record.id,
    ao5Ms: record.ao5Ms,
    bestMs: typeof record.bestMs === 'number' ? record.bestMs : 0,
    worstMs: typeof record.worstMs === 'number' ? record.worstMs : 0,
    bestIndex: typeof record.bestIndex === 'number' ? record.bestIndex : 0,
    worstIndex: typeof record.worstIndex === 'number' ? record.worstIndex : 0,
    solves,
    completedAt: typeof record.completedAt === 'number' ? record.completedAt : 0,
  };
}

function parseAchievementsData(data: DocumentData | undefined): UserAchievements {
  if (!data) {
    return createEmptyAchievements();
  }

  const recentSolves = Array.isArray(data.recentSolves)
    ? data.recentSolves
        .map(parseStoredSolve)
        .filter((item): item is StoredSolve => item !== null)
        .slice(0, MAX_RECENT_SOLVES)
    : [];

  return {
    fastestSolve: parseStoredSolve(data.fastestSolve),
    recentSolves,
    bestAo5Contest: parseAo5Contest(data.bestAo5Contest),
    lastAo5Contest: parseAo5Contest(data.lastAo5Contest),
    totalSolves: typeof data.totalSolves === 'number' ? data.totalSolves : recentSolves.length,
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
  };
}

/**
 * Subscribes in real time to the signed-in user's Cloud Firestore achievements document.
 */
export function subscribeUserAchievements(
  uid: string,
  onData: (achievements: UserAchievements) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const docRef = getSummaryDocRef(uid);
  return onSnapshot(
    docRef,
    (snapshot) => {
      onData(snapshot.exists() ? parseAchievementsData(snapshot.data()) : createEmptyAchievements());
    },
    (error) => {
      onError(error);
    },
  );
}

/**
 * Atomically records a single solve in Cloud Firestore for the given user.
 */
export async function saveUserSolve(uid: string, solve: StoredSolve): Promise<void> {
  if (!db) {
    throw new Error('Firebase Firestore chưa được cấu hình.');
  }
  const firestore = db;
  const docRef = getSummaryDocRef(uid);

  await runTransaction(firestore, async (transaction) => {
    const snapshot = await transaction.get(docRef);
    const current = snapshot.exists()
      ? parseAchievementsData(snapshot.data())
      : createEmptyAchievements();
    const next = recordSolveInAchievements(current, solve);
    transaction.set(docRef, next);
  });
}

/**
 * Atomically records a completed 5-solve Ao5 contest in Cloud Firestore.
 */
export async function saveUserAo5Contest(uid: string, contest: Ao5ContestResult): Promise<void> {
  if (!db) {
    throw new Error('Firebase Firestore chưa được cấu hình.');
  }
  const firestore = db;
  const docRef = getSummaryDocRef(uid);

  await runTransaction(firestore, async (transaction) => {
    const snapshot = await transaction.get(docRef);
    const current = snapshot.exists()
      ? parseAchievementsData(snapshot.data())
      : createEmptyAchievements();
    const next = recordAo5ContestInAchievements(current, contest);
    transaction.set(docRef, next);
  });
}
