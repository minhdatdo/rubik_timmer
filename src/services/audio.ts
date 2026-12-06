export interface SoundController {
  unlock(): Promise<void>;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  playTouch(): void;
  playReady(): void;
  playStop(): void;
  vibrateReady(): void;
  vibrateStop(): void;
}

interface ToneSpec {
  frequency: number;
  endFrequency?: number;
  durationMs: number;
  gain: number;
  type: OscillatorType;
}

type AudioContextConstructor = typeof AudioContext;

const TOUCH_TONE: ToneSpec = {
  frequency: 600,
  endFrequency: 300,
  durationMs: 18,
  gain: 0.06,
  type: 'triangle',
};

const READY_TONE: ToneSpec = {
  frequency: 880,
  durationMs: 80,
  gain: 0.14,
  type: 'sine',
};

const STOP_TONE: ToneSpec = {
  frequency: 220,
  endFrequency: 110,
  durationMs: 100,
  gain: 0.2,
  type: 'triangle',
};

function getAudioContextConstructor(): AudioContextConstructor | undefined {
  const scope = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextConstructor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

function vibrate(durationMs: number): void {
  try {
    if (typeof navigator !== 'undefined') {
      navigator.vibrate?.(durationMs);
    }
  } catch {
    // Ignore vibration errors in unsupported or restricted environments.
  }
}

/**
 * Creates a Web Audio synthesizer and haptic controller for Stackmat feedback.
 */
export function createSoundController(): SoundController {
  let audioContext: AudioContext | null = null;
  let muted = false;

  function ensureContext(): AudioContext | null {
    if (audioContext) {
      return audioContext;
    }

    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      return null;
    }

    try {
      audioContext = new Ctor();
      return audioContext;
    } catch {
      return null;
    }
  }

  function playTone(spec: ToneSpec): void {
    if (muted) {
      return;
    }

    try {
      const ctx = ensureContext();
      if (!ctx) {
        return;
      }

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const durationSec = spec.durationMs / 1000;

      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = spec.type;
      oscillator.frequency.setValueAtTime(spec.frequency, now);
      if (spec.endFrequency !== undefined && spec.endFrequency > 0) {
        oscillator.frequency.exponentialRampToValueAtTime(
          spec.endFrequency,
          now + durationSec,
        );
      }

      gainNode.gain.setValueAtTime(spec.gain, now);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.onended = () => {
        oscillator.disconnect();
        gainNode.disconnect();
      };

      oscillator.start(now);
      oscillator.stop(now + durationSec);
    } catch {
      // Ignore Web Audio errors when audio playback is blocked or unavailable.
    }
  }

  return {
    async unlock(): Promise<void> {
      try {
        const ctx = ensureContext();
        if (ctx && ctx.state === 'suspended') {
          await ctx.resume();
        }
      } catch {
        // Ignore unlock errors when browser blocks AudioContext creation/resume.
      }
    },

    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
    },

    isMuted(): boolean {
      return muted;
    },

    playTouch(): void {
      playTone(TOUCH_TONE);
    },

    playReady(): void {
      playTone(READY_TONE);
    },

    playStop(): void {
      playTone(STOP_TONE);
    },

    vibrateReady(): void {
      vibrate(30);
    },

    vibrateStop(): void {
      vibrate(50);
    },
  };
}
