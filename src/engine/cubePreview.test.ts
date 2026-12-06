import { describe, expect, it } from 'vitest';
import {
  WCA_FACE_COLORS,
  applyScrambleToCube,
  createSolvedCube,
  type CubeFace,
  type CubeNetState,
} from './cubePreview';

const ALL_FACES: readonly CubeFace[] = ['U', 'R', 'F', 'D', 'L', 'B'];

function expectCubeInvariants(cube: CubeNetState): void {
  const counts: Record<CubeFace, number> = {
    U: 0,
    R: 0,
    F: 0,
    D: 0,
    L: 0,
    B: 0,
  };

  for (const face of ALL_FACES) {
    expect(cube[face]).toHaveLength(9);
    expect(cube[face][4]).toBe(face);
    for (const sticker of cube[face]) {
      counts[sticker] += 1;
    }
  }

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  expect(total).toBe(54);
  for (const face of ALL_FACES) {
    expect(counts[face]).toBe(9);
  }
}

describe('cubePreview', () => {
  describe('solved state & token sanitization', () => {
    it('creates a solved cube with 9 matching stickers on each face', () => {
      const solved = createSolvedCube();

      for (const face of ALL_FACES) {
        expect(solved[face]).toEqual([
          face, face, face,
          face, face, face,
          face, face, face,
        ]);
      }
      expect(Object.keys(WCA_FACE_COLORS)).toHaveLength(6);
      expectCubeInvariants(solved);
    });

    it('returns a solved cube for empty or whitespace-only scrambles', () => {
      const solved = createSolvedCube();
      expect(applyScrambleToCube('')).toEqual(solved);
      expect(applyScrambleToCube('   \t\n  ')).toEqual(solved);
    });

    it('safely ignores unknown or malformed tokens without throwing', () => {
      expect(applyScrambleToCube('INVALID X Y2 Rw M2 U3')).toEqual(createSolvedCube());
      expect(applyScrambleToCube('  R   foo  R\'  bar2  ')).toEqual(createSolvedCube());
    });
  });

  describe('single face clockwise quarter turns', () => {
    it('applies U move to F, L, B, R top rows', () => {
      const cube = applyScrambleToCube('U');
      expect(cube.U).toEqual(createSolvedCube().U);
      expect([cube.L[0], cube.L[1], cube.L[2]]).toEqual(['F', 'F', 'F']);
      expect([cube.B[0], cube.B[1], cube.B[2]]).toEqual(['L', 'L', 'L']);
      expect([cube.R[0], cube.R[1], cube.R[2]]).toEqual(['B', 'B', 'B']);
      expect([cube.F[0], cube.F[1], cube.F[2]]).toEqual(['R', 'R', 'R']);
      expect([cube.F[3], cube.F[4], cube.F[5]]).toEqual(['F', 'F', 'F']);
    });

    it('applies D move to F, R, B, L bottom rows', () => {
      const cube = applyScrambleToCube('D');
      expect(cube.D).toEqual(createSolvedCube().D);
      expect([cube.R[6], cube.R[7], cube.R[8]]).toEqual(['F', 'F', 'F']);
      expect([cube.B[6], cube.B[7], cube.B[8]]).toEqual(['R', 'R', 'R']);
      expect([cube.L[6], cube.L[7], cube.L[8]]).toEqual(['B', 'B', 'B']);
      expect([cube.F[6], cube.F[7], cube.F[8]]).toEqual(['L', 'L', 'L']);
      expect([cube.F[0], cube.F[1], cube.F[2]]).toEqual(['F', 'F', 'F']);
    });

    it('applies R move to F, U, B, D columns with B mirrored', () => {
      const cube = applyScrambleToCube('R');
      expect(cube.R).toEqual(createSolvedCube().R);
      expect([cube.U[2], cube.U[5], cube.U[8]]).toEqual(['F', 'F', 'F']);
      expect([cube.B[6], cube.B[3], cube.B[0]]).toEqual(['U', 'U', 'U']);
      expect([cube.D[2], cube.D[5], cube.D[8]]).toEqual(['B', 'B', 'B']);
      expect([cube.F[2], cube.F[5], cube.F[8]]).toEqual(['D', 'D', 'D']);
      expect([cube.B[2], cube.B[5], cube.B[8]]).toEqual(['B', 'B', 'B']);
    });

    it('applies L move to U, F, D, B columns with B mirrored', () => {
      const cube = applyScrambleToCube('L');
      expect(cube.L).toEqual(createSolvedCube().L);
      expect([cube.F[0], cube.F[3], cube.F[6]]).toEqual(['U', 'U', 'U']);
      expect([cube.D[0], cube.D[3], cube.D[6]]).toEqual(['F', 'F', 'F']);
      expect([cube.B[8], cube.B[5], cube.B[2]]).toEqual(['D', 'D', 'D']);
      expect([cube.U[0], cube.U[3], cube.U[6]]).toEqual(['B', 'B', 'B']);
      expect([cube.B[0], cube.B[3], cube.B[6]]).toEqual(['B', 'B', 'B']);
    });

    it('applies F move to U, R, D, L adjacent strips and rotates F', () => {
      const cube = applyScrambleToCube('F');
      expect(cube.F).toEqual(createSolvedCube().F);
      expect([cube.R[0], cube.R[3], cube.R[6]]).toEqual(['U', 'U', 'U']);
      expect([cube.D[2], cube.D[1], cube.D[0]]).toEqual(['R', 'R', 'R']);
      expect([cube.L[8], cube.L[5], cube.L[2]]).toEqual(['D', 'D', 'D']);
      expect([cube.U[6], cube.U[7], cube.U[8]]).toEqual(['L', 'L', 'L']);
      expect([cube.U[0], cube.U[1], cube.U[2]]).toEqual(['U', 'U', 'U']);
    });

    it('applies B move to U, L, D, R adjacent strips', () => {
      const cube = applyScrambleToCube('B');
      expect(cube.B).toEqual(createSolvedCube().B);
      expect([cube.L[0], cube.L[3], cube.L[6]]).toEqual(['U', 'U', 'U']);
      expect([cube.D[6], cube.D[7], cube.D[8]]).toEqual(['L', 'L', 'L']);
      expect([cube.R[8], cube.R[5], cube.R[2]]).toEqual(['D', 'D', 'D']);
      expect([cube.U[2], cube.U[1], cube.U[0]]).toEqual(['R', 'R', 'R']);
      expect([cube.D[0], cube.D[1], cube.D[2]]).toEqual(['D', 'D', 'D']);
    });

    it('rotates a mixed face clockwise accurately on subsequent move', () => {
      // After U, F top row becomes [R, R, R]; rotating F CW moves F[0,1,2] to F[2,5,8]
      const cube = applyScrambleToCube('U F');
      expect([cube.F[2], cube.F[5], cube.F[8]]).toEqual(['R', 'R', 'R']);
      expect([cube.F[0], cube.F[3], cube.F[6]]).toEqual(['F', 'F', 'F']);
    });
  });

  describe('group identities & inverses', () => {
    it('cancels each face move with its prime inverse', () => {
      const solved = createSolvedCube();
      for (const face of ALL_FACES) {
        expect(applyScrambleToCube(`${face} ${face}'`)).toEqual(solved);
        expect(applyScrambleToCube(`${face}' ${face}`)).toEqual(solved);
        expect(applyScrambleToCube(`${face}2 ${face}2`)).toEqual(solved);
        expect(applyScrambleToCube(`${face} ${face} ${face} ${face}`)).toEqual(solved);
      }
    });

    it('treats R2 as two R quarter turns and solves R2 R\' R\'', () => {
      const r2 = applyScrambleToCube('R2');
      expect(r2).toEqual(applyScrambleToCube('R R'));
      expect(applyScrambleToCube("R2 R' R'")).toEqual(createSolvedCube());
    });

    it('returns to solved after 6 sexy moves (R U R\' U\')', () => {
      const sexy = "R U R' U'";
      expect(applyScrambleToCube(sexy)).not.toEqual(createSolvedCube());
      expect(applyScrambleToCube(Array(6).fill(sexy).join(' '))).toEqual(createSolvedCube());
    });

    it('returns to solved after 2 T-perms', () => {
      const tPerm = "R U R' U' R' F R2 U' R' U' R U R' F'";
      expect(applyScrambleToCube(tPerm)).not.toEqual(createSolvedCube());
      expect(applyScrambleToCube(`${tPerm} ${tPerm}`)).toEqual(createSolvedCube());
    });
  });

  describe('full scrambles & invariants', () => {
    it('preserves 9 stickers per color, 54 total, and fixed centers on Superflip', () => {
      const superflip = "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2";
      const cube = applyScrambleToCube(superflip);

      expectCubeInvariants(cube);
      // Superflip flips all 12 edges while leaving corners and centers solved
      expect(cube.U).toEqual([
        'U', 'B', 'U',
        'L', 'U', 'R',
        'U', 'F', 'U',
      ]);
      expect(cube.F[1]).toBe('U');
    });

    it('preserves 9 stickers per color, 54 total, and fixed centers on a 20-move WCA scramble', () => {
      const wcaScramble = "D2 R2 B2 F2 U L2 D' U2 B2 R2 B' D' B' R D' F' L2 R' F' U'";
      const cube = applyScrambleToCube(wcaScramble);

      expectCubeInvariants(cube);
      expect(cube).not.toEqual(createSolvedCube());
    });
  });
});
