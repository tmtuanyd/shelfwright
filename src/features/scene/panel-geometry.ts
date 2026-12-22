import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Axis } from "@/domain/parts";

/** Real size of one repeat of the wood texture, in metres: along the grain and across it. */
export const TEXTURE_SIZE = { along: 2.4, across: 0.6 };

/** Rounding of every board edge, in metres. Enough to catch the light, as sanded edges do. */
export const EDGE_RADIUS = 0.0016;

/** Steps used to round each edge. Two are enough at the size boards appear on screen. */
const ROUNDING_STEPS = 2;

/** Material slots: the two large faces, and the four narrow edges. */
export const FACE_SLOT = 0;
export const EDGE_SLOT = 1;

type Triple = [number, number, number];
const AXIS_INDEX: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

/**
 * A board with rounded edges, built so that wood looks like wood: texture coordinates follow
 * the grain at real scale, and the edges are a separate slot because plywood shows its layers
 * there.
 *
 * All arguments are primitives, so React Three Fiber rebuilds the geometry only when one of
 * them really changes, and disposes the old one.
 */
export class PanelGeometry extends BufferGeometry {
  constructor(sizeX: number, sizeY: number, sizeZ: number, normal: Axis, grain: Axis, radius: number, seed: number) {
    super();
    const half: Triple = [sizeX / 2, sizeY / 2, sizeZ / 2];
    const r = Math.min(radius, ...half);
    const normalAxis = AXIS_INDEX[normal];
    const grainAxis = AXIS_INDEX[grain];
    const acrossAxis = 3 - normalAxis - grainAxis;
    const offsetAlong = fraction(seed * 0.618034);
    const offsetAcross = fraction(seed * 0.414214);

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const slots: { slot: number; indices: number[] }[] = [];

    for (const faceAxis of [0, 1, 2]) {
      const u = (faceAxis + 1) % 3;
      const v = (faceAxis + 2) % 3;
      const isFace = faceAxis === normalAxis;
      const uLine = roundedLine(half[u] ?? 0, r);
      const vLine = roundedLine(half[v] ?? 0, r);

      for (const side of [1, -1]) {
        const first = positions.length / 3;
        for (const vPoint of vLine) {
          for (const uPoint of uLine) {
            // A direction on the unit cube, normalised, gives an even quarter-round at corners.
            const direction: Triple = [0, 0, 0];
            direction[faceAxis] = side;
            direction[u] = uPoint.slope;
            direction[v] = vPoint.slope;
            const length = Math.hypot(...direction);

            const point: Triple = [0, 0, 0];
            point[faceAxis] = side * ((half[faceAxis] ?? 0) - r);
            point[u] = uPoint.base;
            point[v] = vPoint.base;
            for (const axis of [0, 1, 2]) {
              const component = (direction[axis] ?? 0) / length;
              point[axis] = (point[axis] ?? 0) + r * component;
              normals.push(component);
            }
            positions.push(...point);

            if (isFace) {
              uvs.push((point[grainAxis] ?? 0) / TEXTURE_SIZE.along + offsetAlong, (point[acrossAxis] ?? 0) / TEXTURE_SIZE.across + offsetAcross);
            } else {
              const lengthAxis = 3 - faceAxis - normalAxis;
              const thickness = 2 * (half[normalAxis] ?? 1);
              uvs.push((point[lengthAxis] ?? 0) / TEXTURE_SIZE.along + offsetAlong, (point[normalAxis] ?? 0) / thickness + 0.5);
            }
          }
        }
        slots.push({ slot: isFace ? FACE_SLOT : EDGE_SLOT, indices: gridIndices(first, uLine.length, vLine.length, side === 1) });
      }
    }

    this.setAttribute("position", new Float32BufferAttribute(positions, 3));
    this.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    this.setAttribute("uv", new Float32BufferAttribute(uvs, 2));

    // Faces first, so each material needs one draw call.
    const ordered = slots.sort((a, b) => a.slot - b.slot);
    this.setIndex(ordered.flatMap(({ indices }) => indices));
    for (const slot of [FACE_SLOT, EDGE_SLOT]) {
      const count = (wanted: (candidate: number) => boolean) =>
        ordered.filter((entry) => wanted(entry.slot)).reduce((total, { indices }) => total + indices.length, 0);
      this.addGroup(count((candidate) => candidate < slot), count((candidate) => candidate === slot), slot);
    }
  }
}

type LinePoint = { base: number; slope: number };

/** Points across one side: a rounded corner, the flat middle, a rounded corner. */
function roundedLine(half: number, radius: number): LinePoint[] {
  const inner = half - radius;
  const slopes = Array.from({ length: ROUNDING_STEPS + 1 }, (_, step) => Math.tan((Math.PI / 4) * (step / ROUNDING_STEPS)));
  return [...slopes.toReversed().map((slope) => ({ base: -inner, slope: -slope })), ...slopes.map((slope) => ({ base: inner, slope }))];
}

function gridIndices(first: number, columns: number, rows: number, isFront: boolean): number[] {
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const a = first + row * columns + column;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      if (isFront) indices.push(a, b, d, a, d, c);
      else indices.push(a, d, b, a, c, d);
    }
  }
  return indices;
}

function fraction(value: number): number {
  return value - Math.floor(value);
}
