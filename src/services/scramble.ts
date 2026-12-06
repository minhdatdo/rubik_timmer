import { randomScrambleForEvent } from 'cubing/scramble';

/**
 * Generates a single WCA 3x3x3 scramble string.
 */
export async function generate333Scramble(): Promise<string> {
  const alg = await randomScrambleForEvent('333');
  return alg.toString();
}

export interface ScrambleQueue {
  getInitialScramble(): Promise<string>;
  consumeAndPrefetch(): Promise<string>;
  refreshCurrent(): Promise<string>;
  dispose(): void;
}

/**
 * Creates a 3x3 scramble queue that keeps one backup scramble prefetched
 * so solve transitions and manual refreshes resolve without waiting.
 */
export function createScrambleQueue(): ScrambleQueue {
  let disposed = false;
  let prefetchToken = 0;
  let readyScramble: string | null = null;
  let inflightPrefetch: Promise<string> | null = null;

  function startPrefetch(): void {
    if (disposed) {
      return;
    }

    const token = ++prefetchToken;
    readyScramble = null;

    const promise = generate333Scramble()
      .then((scramble) => {
        if (!disposed && token === prefetchToken) {
          readyScramble = scramble;
          inflightPrefetch = null;
        }
        return scramble;
      })
      .catch((error: unknown) => {
        if (!disposed && token === prefetchToken) {
          inflightPrefetch = null;
        }
        throw error;
      });

    inflightPrefetch = promise;
    // Avoid unhandled rejection noise if background prefetch fails before consumption.
    promise.catch(() => {});
  }

  function takeAndPrefetch(): Promise<string> {
    if (disposed) {
      return Promise.reject(new Error('ScrambleQueue has been disposed'));
    }

    if (readyScramble !== null) {
      const next = readyScramble;
      readyScramble = null;
      startPrefetch();
      return Promise.resolve(next);
    }

    if (inflightPrefetch !== null) {
      const pending = inflightPrefetch;
      inflightPrefetch = null;
      startPrefetch();
      return pending;
    }

    const fallback = generate333Scramble();
    startPrefetch();
    return fallback;
  }

  // Warm up cubing worker and queue the first scramble immediately.
  startPrefetch();

  return {
    getInitialScramble(): Promise<string> {
      return takeAndPrefetch();
    },

    consumeAndPrefetch(): Promise<string> {
      return takeAndPrefetch();
    },

    refreshCurrent(): Promise<string> {
      return takeAndPrefetch();
    },

    dispose(): void {
      disposed = true;
      prefetchToken += 1;
      readyScramble = null;
      inflightPrefetch = null;
    },
  };
}
