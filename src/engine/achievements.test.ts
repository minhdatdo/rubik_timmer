import { describe, expect, it } from 'vitest';
import {
  AO5_SIZE,
  MAX_RECENT_SOLVES,
  calculateRecentAo5,
  calculateWcaAo5,
  createEmptyAchievements,
  recordAo5ContestInAchievements,
  recordSolveInAchievements,
  type Ao5ContestResult,
  type StoredSolve,
} from './achievements';

function makeSolve(id: string, timeMs: number, completedAt = 1000, source: 'timer' | 'ao5' = 'timer'): StoredSolve {
  return {
    id,
    timeMs,
    scramble: `R U R' U' (${id})`,
    completedAt,
    source,
  };
}

describe('achievements engine', () => {
  it('returns null for WCA Ao5 when fewer than 5 solves exist', () => {
    expect(calculateWcaAo5([])).toBeNull();
    expect(calculateWcaAo5([makeSolve('1', 10000), makeSolve('2', 11000)])).toBeNull();
    expect(
      calculateWcaAo5([
        makeSolve('1', 10000),
        makeSolve('2', 11000),
        makeSolve('3', 12000),
        makeSolve('4', 13000),
      ]),
    ).toBeNull();
  });

  it('computes WCA Ao5 by dropping fastest and slowest and rounding middle 3', () => {
    const solves = [
      makeSolve('1', 12000),
      makeSolve('2', 9500), // best
      makeSolve('3', 15000), // worst
      makeSolve('4', 11000),
      makeSolve('5', 10001),
    ];

    const result = calculateWcaAo5(solves);
    expect(result).toEqual({
      ao5Ms: Math.round((12000 + 11000 + 10001) / 3),
      bestIndex: 1,
      worstIndex: 2,
      bestMs: 9500,
      worstMs: 15000,
    });
  });

  it('handles identical solve times cleanly with distinct best and worst indices', () => {
    const solves = Array.from({ length: AO5_SIZE }, (_, idx) => makeSolve(`s${idx}`, 10500));
    const result = calculateWcaAo5(solves);
    expect(result).not.toBeNull();
    expect(result?.ao5Ms).toBe(10500);
    expect(result?.bestIndex).not.toBe(result?.worstIndex);
  });

  it('caps recentSolves at 20 newest-first while preserving an older all-time PB', () => {
    let state = createEmptyAchievements();

    // First solve is an all-time PB (8.000s)
    state = recordSolveInAchievements(state, makeSolve('pb', 8000, 100));

    // Add 22 slower solves afterward
    for (let i = 1; i <= 22; i += 1) {
      state = recordSolveInAchievements(state, makeSolve(`s${i}`, 12000 + i * 100, 100 + i));
    }

    expect(state.recentSolves).toHaveLength(MAX_RECENT_SOLVES);
    expect(state.recentSolves[0].id).toBe('s22');
    expect(state.recentSolves[MAX_RECENT_SOLVES - 1].id).toBe('s3');
    expect(state.recentSolves.some((s) => s.id === 'pb')).toBe(false);
    expect(state.fastestSolve?.id).toBe('pb');
    expect(state.fastestSolve?.timeMs).toBe(8000);
    expect(state.totalSolves).toBe(23);

    // Recent Ao5 uses the 5 newest solves: s22(14200), s21(14100), s20(14000), s19(13900), s18(13800)
    const recentAo5 = calculateRecentAo5(state.recentSolves);
    expect(recentAo5?.ao5Ms).toBe(14000);
  });

  it('ignores duplicate solve IDs', () => {
    let state = createEmptyAchievements();
    const solve = makeSolve('dup', 10200, 500);
    state = recordSolveInAchievements(state, solve);
    state = recordSolveInAchievements(state, solve);

    expect(state.recentSolves).toHaveLength(1);
    expect(state.totalSolves).toBe(1);
  });

  it('records Ao5 contests, updates bestAo5Contest, and syncs contest solves', () => {
    let state = createEmptyAchievements();

    const contest1Solves = [
      makeSolve('c1_1', 12000, 1001, 'ao5'),
      makeSolve('c1_2', 11000, 1002, 'ao5'),
      makeSolve('c1_3', 10000, 1003, 'ao5'),
      makeSolve('c1_4', 13000, 1004, 'ao5'),
      makeSolve('c1_5', 11500, 1005, 'ao5'),
    ];
    const calc1 = calculateWcaAo5(contest1Solves)!;
    const contest1: Ao5ContestResult = {
      id: 'contest_1',
      ...calc1,
      solves: contest1Solves,
      completedAt: 1005,
    };

    state = recordAo5ContestInAchievements(state, contest1);
    expect(state.bestAo5Contest?.id).toBe('contest_1');
    expect(state.lastAo5Contest?.id).toBe('contest_1');
    expect(state.recentSolves).toHaveLength(5);
    expect(state.fastestSolve?.id).toBe('c1_3');

    // Slower second contest should update lastAo5Contest but keep bestAo5Contest
    const contest2Solves = contest1Solves.map((s, idx) =>
      makeSolve(`c2_${idx}`, s.timeMs + 2000, 2000 + idx, 'ao5'),
    );
    const calc2 = calculateWcaAo5(contest2Solves)!;
    const contest2: Ao5ContestResult = {
      id: 'contest_2',
      ...calc2,
      solves: contest2Solves,
      completedAt: 2005,
    };

    state = recordAo5ContestInAchievements(state, contest2);
    expect(state.bestAo5Contest?.id).toBe('contest_1');
    expect(state.lastAo5Contest?.id).toBe('contest_2');
    expect(state.recentSolves).toHaveLength(10);
  });
});
