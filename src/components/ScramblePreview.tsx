import { useMemo } from 'react';
import {
  applyScrambleToCube,
  WCA_FACE_COLORS,
  type CubeFace,
} from '../engine/cubePreview';
import type { TimerPhase } from '../engine/timerEngine';

export interface ScramblePreviewProps {
  scramble: string;
  phase: TimerPhase;
  isLoading: boolean;
}

interface FacePlacement {
  readonly face: CubeFace;
  readonly col: number;
  readonly row: number;
}

const FACE_LAYOUT: readonly FacePlacement[] = [
  { face: 'U', col: 1, row: 0 },
  { face: 'L', col: 0, row: 1 },
  { face: 'F', col: 1, row: 1 },
  { face: 'R', col: 2, row: 1 },
  { face: 'B', col: 3, row: 1 },
  { face: 'D', col: 1, row: 2 },
];

const STICKER_SIZE = 10;
const STICKER_GAP = 2;
const STICKER_STEP = STICKER_SIZE + STICKER_GAP;
const FACE_SIZE = 3 * STICKER_SIZE + 2 * STICKER_GAP;
const FACE_GAP = 4;
const FACE_STRIDE = FACE_SIZE + FACE_GAP;
const NET_PADDING = 2;
const SVG_WIDTH = 2 * NET_PADDING + 4 * FACE_SIZE + 3 * FACE_GAP;
const SVG_HEIGHT = 2 * NET_PADDING + 3 * FACE_SIZE + 2 * FACE_GAP;

function getPreviewOpacityClass(phase: TimerPhase, isLoading: boolean, hasScramble: boolean): string {
  if (phase === 'RUNNING') {
    return 'opacity-10 pointer-events-none';
  }
  if (phase === 'STOPPED') {
    return 'opacity-35';
  }
  if (isLoading && !hasScramble) {
    return 'opacity-50';
  }
  return 'opacity-100';
}

/**
 * Renders a 2D unfolded WCA 4x3 cube net preview for the current 3x3x3 scramble.
 */
export function ScramblePreview({ scramble, phase, isLoading }: ScramblePreviewProps) {
  const cubeState = useMemo(() => applyScrambleToCube(scramble), [scramble]);
  const opacityClass = getPreviewOpacityClass(phase, isLoading, Boolean(scramble));

  return (
    <div
      data-testid="scramble-preview"
      role="img"
      aria-label="Hình minh họa trạng thái Scramble 3x3"
      className={`inline-flex h-[clamp(44px,12.5dvh,96px)] w-auto shrink-0 items-center justify-center rounded-[14px] border border-[#E5DDD0] bg-white p-1.5 shadow-[0_2px_10px_rgba(30,41,59,0.05)] transition-opacity duration-200 [@media(min-height:540px)]:px-2.5 [@media(min-height:540px)]:py-1.5 ${opacityClass}`}
    >
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        aria-hidden="true"
        className="block h-full w-auto"
      >
        {FACE_LAYOUT.map(({ face, col, row }) => {
          const faceX = NET_PADDING + col * FACE_STRIDE;
          const faceY = NET_PADDING + row * FACE_STRIDE;

          return cubeState[face].map((sticker, index) => {
            const stickerCol = index % 3;
            const stickerRow = Math.floor(index / 3);
            const isWhite = sticker === 'U';

            return (
              <rect
                key={`${face}-${index}`}
                x={faceX + stickerCol * STICKER_STEP}
                y={faceY + stickerRow * STICKER_STEP}
                width={STICKER_SIZE}
                height={STICKER_SIZE}
                rx={2}
                fill={isWhite ? '#FFFFFF' : WCA_FACE_COLORS[sticker]}
                stroke={isWhite ? '#CBD5E1' : 'rgba(15, 23, 42, 0.12)'}
                strokeWidth={isWhite ? 0.9 : 0.5}
              />
            );
          });
        })}
      </svg>
    </div>
  );
}
