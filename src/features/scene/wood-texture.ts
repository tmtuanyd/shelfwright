import type { MaterialId } from "@/domain/catalog";

export type WoodSpecies = Exclude<MaterialId, "mdf">;
export type Pixels = { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> };

type Colour = [number, number, number];

type Look = {
  light: Colour;
  dark: Colour;
  /** Growth rings across one repeat. A whole number, so the texture tiles. */
  rings: number;
  /** How far the rings wander. More gives wider arches. */
  wander: number;
  /** Strength of rings, fine fibres and open pores. */
  contrast: { ring: number; fibre: number; pore: number };
  /** Solid boards are glued up from staves. Plywood is peeled in one sheet. */
  staves: number;
};

const LOOKS: Record<WoodSpecies, Look> = {
  birch: {
    light: [236, 212, 172],
    dark: [208, 172, 122],
    rings: 9,
    wander: 5,
    contrast: { ring: 0.34, fibre: 0.2, pore: 0 },
    staves: 1,
  },
  oak: {
    light: [224, 194, 150],
    dark: [172, 132, 88],
    rings: 40,
    wander: 13,
    contrast: { ring: 0.42, fibre: 0.26, pore: 0.3 },
    staves: 6,
  },
  walnut: {
    light: [148, 101, 68],
    dark: [78, 47, 29],
    rings: 30,
    wander: 14,
    contrast: { ring: 0.55, fibre: 0.24, pore: 0.18 },
    staves: 5,
  },
};

const SIZE = 1024;

/** Paints a seamless sheet of wood. The grain runs along x. Pure, so it can run in a worker. */
export function paintWood(species: WoodSpecies): Pixels {
  const look = LOOKS[species];
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    const across = y / SIZE;
    const stave = Math.floor(across * look.staves);
    const shift = look.staves > 1 ? hash(stave, 7, 1) : 0;
    const staveTone = look.staves > 1 ? (hash(stave, 3, 2) - 0.5) * 0.34 : 0;
    const seam = seamShade(across * look.staves - stave, look.staves);

    for (let x = 0; x < SIZE; x += 1) {
      const along = (x / SIZE + shift) % 1;
      const drift = noise(along, across, 2, 3, 11 + stave) + 0.35 * noise(along, across, 5, 7, 23 + stave);
      const ring = fraction(across * look.rings + drift * look.wander);
      // Each ring darkens slowly, then stops at once: summer wood against next spring's.
      const summerWood = ring ** 3 * (1 - smoothstep(0.93, 1, ring));
      const fibre = noise(along, across, 20, 420, 31) - 0.5;
      const pore = look.contrast.pore > 0 ? smoothstep(0.74, 0.9, noise(along, across, 70, 360, 47)) * (0.35 + summerWood) : 0;
      const cloud = noise(along, across, 3, 4, 59) - 0.5;

      const darkness = 0.28 + staveTone + cloud * 0.22 + summerWood * look.contrast.ring + fibre * look.contrast.fibre + pore * look.contrast.pore + seam;
      const mix = Math.min(1, Math.max(0, darkness));
      const pixel = (y * SIZE + x) * 4;
      for (const channel of [0, 1, 2] as const) data[pixel + channel] = look.light[channel] + (look.dark[channel] - look.light[channel]) * mix;
      data[pixel + 3] = 255;
    }
  }
  return { width: SIZE, height: SIZE, data };
}

/** The layered edge of plywood: thin sheets with the grain turned at every layer. */
export function paintPlywoodEdge(): Pixels {
  const width = 256;
  const height = 64;
  const layers = 13;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const layer = Math.floor((y / height) * layers);
    const isEndGrain = layer % 2 === 1;
    const glueLine = fraction((y / height) * layers) < 0.2 ? 0.2 : 0;
    for (let x = 0; x < width; x += 1) {
      const speck = noise(x / width, y / height, 60, 40, 71) * 0.18;
      const mix = (isEndGrain ? 0.72 : 0.12) + glueLine + speck;
      const pixel = (y * width + x) * 4;
      data[pixel] = 226 - 84 * mix;
      data[pixel + 1] = 192 - 88 * mix;
      data[pixel + 2] = 142 - 84 * mix;
      data[pixel + 3] = 255;
    }
  }
  return { width, height, data };
}

/** Smooth noise from 0 to 1 that repeats after `periodX` by `periodY` cells. */
function noise(x: number, y: number, periodX: number, periodY: number, seed: number): number {
  const cellX = Math.floor(x * periodX);
  const cellY = Math.floor(y * periodY);
  const fx = ease(x * periodX - cellX);
  const fy = ease(y * periodY - cellY);
  const corner = (dx: number, dy: number) => hash((cellX + dx) % periodX, (cellY + dy) % periodY, seed);
  const top = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * fx;
  const bottom = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * fx;
  return top + (bottom - top) * fy;
}

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x + 1, 374_761_393) ^ Math.imul(y + 1, 668_265_263) ^ Math.imul(seed + 1, 1_274_126_177);
  h = Math.imul(h ^ (h >>> 13), 1_103_515_245);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

function seamShade(position: number, staves: number): number {
  if (staves === 1) return 0;
  return Math.min(position, 1 - position) < 0.008 ? 0.16 : 0;
}

function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

function smoothstep(from: number, to: number, value: number): number {
  return ease(Math.min(1, Math.max(0, (value - from) / (to - from))));
}

function fraction(value: number): number {
  return value - Math.floor(value);
}
