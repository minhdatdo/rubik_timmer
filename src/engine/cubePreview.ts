export type CubeFace = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type FaceStickers = [
  CubeFace, CubeFace, CubeFace,
  CubeFace, CubeFace, CubeFace,
  CubeFace, CubeFace, CubeFace,
];

export type CubeNetState = Record<CubeFace, FaceStickers>;

export const WCA_FACE_COLORS: Record<CubeFace, string> = {
  U: '#F8FAFC',
  R: '#EF4444',
  F: '#22C55E',
  D: '#FACC15',
  L: '#F97316',
  B: '#3B82F6',
};

type StripIndices = readonly [number, number, number];
type StripSpec = readonly [CubeFace, StripIndices];
type MoveCycle = readonly [StripSpec, StripSpec, StripSpec, StripSpec];

/**
 * Clockwise quarter-turn adjacent strip cycles `[a, b, c, d]` shifting `a -> b -> c -> d -> a`.
 */
const ADJACENT_MOVE_CYCLES: Record<CubeFace, MoveCycle> = {
  U: [['F', [0, 1, 2]], ['L', [0, 1, 2]], ['B', [0, 1, 2]], ['R', [0, 1, 2]]],
  D: [['F', [6, 7, 8]], ['R', [6, 7, 8]], ['B', [6, 7, 8]], ['L', [6, 7, 8]]],
  R: [['F', [2, 5, 8]], ['U', [2, 5, 8]], ['B', [6, 3, 0]], ['D', [2, 5, 8]]],
  L: [['U', [0, 3, 6]], ['F', [0, 3, 6]], ['D', [0, 3, 6]], ['B', [8, 5, 2]]],
  F: [['U', [6, 7, 8]], ['R', [0, 3, 6]], ['D', [2, 1, 0]], ['L', [8, 5, 2]]],
  B: [['U', [2, 1, 0]], ['L', [0, 3, 6]], ['D', [6, 7, 8]], ['R', [8, 5, 2]]],
};

const WCA_TOKEN_PATTERN = /^([URFDLB])(2|')?$/;

function createSolvedFace(face: CubeFace): FaceStickers {
  return [face, face, face, face, face, face, face, face, face];
}

/** Creates a solved 3x3x3 cube net where each face has 9 matching stickers. */
export function createSolvedCube(): CubeNetState {
  return {
    U: createSolvedFace('U'),
    R: createSolvedFace('R'),
    F: createSolvedFace('F'),
    D: createSolvedFace('D'),
    L: createSolvedFace('L'),
    B: createSolvedFace('B'),
  };
}

function rotateFaceCW(s: FaceStickers): FaceStickers {
  return [s[6], s[3], s[0], s[7], s[4], s[1], s[8], s[5], s[2]];
}

function readStrip(state: CubeNetState, [face, [i0, i1, i2]]: StripSpec): readonly [CubeFace, CubeFace, CubeFace] {
  const stickers = state[face];
  return [stickers[i0], stickers[i1], stickers[i2]];
}

function writeStrip(
  state: CubeNetState,
  [face, [i0, i1, i2]]: StripSpec,
  values: readonly [CubeFace, CubeFace, CubeFace],
): void {
  const stickers = state[face];
  stickers[i0] = values[0];
  stickers[i1] = values[1];
  stickers[i2] = values[2];
}

function applyQuarterTurn(state: CubeNetState, face: CubeFace): void {
  state[face] = rotateFaceCW(state[face]);

  const cycle = ADJACENT_MOVE_CYCLES[face];
  const lastStrip = readStrip(state, cycle[3]);
  for (let i = 3; i > 0; i -= 1) {
    writeStrip(state, cycle[i], readStrip(state, cycle[i - 1]));
  }
  writeStrip(state, cycle[0], lastStrip);
}

/**
 * Applies a whitespace-separated WCA 3x3x3 scramble to a solved cube net.
 * Empty or unrecognized tokens are safely ignored without throwing.
 */
export function applyScrambleToCube(scramble: string): CubeNetState {
  const state = createSolvedCube();
  const tokens = scramble.trim().split(/\s+/);

  for (const token of tokens) {
    const match = WCA_TOKEN_PATTERN.exec(token);
    if (!match) {
      continue;
    }

    const face = match[1] as CubeFace;
    const modifier = match[2];
    const turns = modifier === '2' ? 2 : modifier === "'" ? 3 : 1;

    for (let t = 0; t < turns; t += 1) {
      applyQuarterTurn(state, face);
    }
  }

  return state;
}
