export const MAX_RECENT_SOLVES = 20;
export const AO5_SIZE = 5;

export type SolveSource = 'timer' | 'ao5';

export interface StoredSolve {
  id: string;
  timeMs: number;
  scramble: string;
  completedAt: number;
  source: SolveSource;
}

export interface Ao5Calculation {
  ao5Ms: number;
  bestIndex: number;
  worstIndex: number;
  bestMs: number;
  worstMs: number;
}

export interface Ao5ContestResult {
  id: string;
  ao5Ms: number;
  bestMs: number;
  worstMs: number;
  bestIndex: number;
  worstIndex: number;
  solves: StoredSolve[];
  completedAt: number;
}

export interface UserAchievements {
  fastestSolve: StoredSolve | null;
  recentSolves: StoredSolve[];
  bestAo5Contest: Ao5ContestResult | null;
  lastAo5Contest: Ao5ContestResult | null;
  totalSolves: number;
  updatedAt: number;
}

function normalizeTimeMs(timeMs: number): number {
  return Number.isFinite(timeMs) ? Math.max(0, Math.floor(timeMs)) : 0;
}

function normalizeSolve(solve: StoredSolve): StoredSolve {
  return {
    id: solve.id,
    timeMs: normalizeTimeMs(solve.timeMs),
    scramble: solve.scramble,
    completedAt: Number.isFinite(solve.completedAt) ? solve.completedAt : Date.now(),
    source: solve.source === 'ao5' ? 'ao5' : 'timer',
  };
}

/**
 * Creates a clean empty UserAchievements document.
 */
export function createEmptyAchievements(): UserAchievements {
  return {
    fastestSolve: null,
    recentSolves: [],
    bestAo5Contest: null,
    lastAo5Contest: null,
    totalSolves: 0,
    updatedAt: 0,
  };
}

/**
 * Generates a unique solve or contest identifier without external dependencies.
 */
export function createAchievementId(prefix = 'solve'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Calculates standard WCA Average of 5 (trimmed mean dropping 1 fastest and 1 slowest).
 * Returns null if fewer than 5 solves are provided.
 */
export function calculateWcaAo5(solves: readonly { timeMs: number }[]): Ao5Calculation | null {
  if (solves.length < AO5_SIZE) {
    return null;
  }

  const target = solves.slice(0, AO5_SIZE);
  let bestIndex = 0;
  let worstIndex = 0;

  for (let i = 1; i < target.length; i += 1) {
    const current = normalizeTimeMs(target[i].timeMs);
    const best = normalizeTimeMs(target[bestIndex].timeMs);
    const worst = normalizeTimeMs(target[worstIndex].timeMs);

    if (current < best) {
      bestIndex = i;
    }
    if (current > worst) {
      worstIndex = i;
    }
  }

  // When all 5 solves have identical times, drop distinct indices (first & last).
  if (bestIndex === worstIndex) {
    worstIndex = target.length - 1;
  }

  let middleSum = 0;
  for (let i = 0; i < target.length; i += 1) {
    if (i !== bestIndex && i !== worstIndex) {
      middleSum += normalizeTimeMs(target[i].timeMs);
    }
  }

  return {
    ao5Ms: Math.round(middleSum / (AO5_SIZE - 2)),
    bestIndex,
    worstIndex,
    bestMs: normalizeTimeMs(target[bestIndex].timeMs),
    worstMs: normalizeTimeMs(target[worstIndex].timeMs),
  };
}

/**
 * Computes WCA Ao5 over the 5 newest solves in `recentSolves`.
 */
export function calculateRecentAo5(recentSolves: readonly StoredSolve[]): Ao5Calculation | null {
  if (recentSolves.length < AO5_SIZE) {
    return null;
  }
  return calculateWcaAo5(recentSolves.slice(0, AO5_SIZE));
}

/**
 * Prepends a completed solve to the rolling 20-solve list and updates the all-time PB.
 */
export function recordSolveInAchievements(
  current: UserAchievements,
  rawSolve: StoredSolve,
): UserAchievements {
  const solve = normalizeSolve(rawSolve);

  if (current.recentSolves.some((item) => item.id === solve.id)) {
    return current;
  }

  const recentSolves = [solve, ...current.recentSolves].slice(0, MAX_RECENT_SOLVES);
  const fastestSolve =
    current.fastestSolve === null || solve.timeMs < current.fastestSolve.timeMs
      ? solve
      : current.fastestSolve;

  return {
    ...current,
    fastestSolve,
    recentSolves,
    totalSolves: current.totalSolves + 1,
    updatedAt: Math.max(current.updatedAt, solve.completedAt),
  };
}

/**
 * Records a completed 5-solve Ao5 contest, ensuring all contest solves are reflected
 * in recentSolves & fastestSolve, and updating lastAo5Contest / bestAo5Contest.
 */
export function recordAo5ContestInAchievements(
  current: UserAchievements,
  contest: Ao5ContestResult,
): UserAchievements {
  let next = current;

  for (const solve of contest.solves) {
    next = recordSolveInAchievements(next, { ...solve, source: 'ao5' });
  }

  const bestAo5Contest =
    next.bestAo5Contest === null || contest.ao5Ms < next.bestAo5Contest.ao5Ms
      ? contest
      : next.bestAo5Contest;

  return {
    ...next,
    bestAo5Contest,
    lastAo5Contest: contest,
    updatedAt: Math.max(next.updatedAt, contest.completedAt),
  };
}
