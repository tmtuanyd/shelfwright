/**
 * Everything the workshop stocks, with the numbers the rules and the price use.
 * Lengths are millimetres, money is euro cents, areas are square metres.
 */

export const PRICE_LIST_VERSION = "2026-12";
export const CURRENCY = "eur";

export type MaterialId = "birch" | "oak" | "walnut" | "mdf";

export type Material = {
  name: string;
  /** The name inside a sentence. */
  noun: string;
  summary: string;
  thickness: number;
  /** Bending stiffness (modulus of elasticity) in gigapascals. Typical published value. */
  stiffnessGPa: number;
  densityKgM3: number;
  hasGrain: boolean;
  /** The thin board used for backs in this material. */
  backBoard: string;
  centsPerM2: number;
};

export const MATERIALS: Record<MaterialId, Material> = {
  birch: {
    name: "Birch plywood",
    noun: "birch plywood",
    summary: "Pale and calm, with its layers left visible on every edge.",
    thickness: 18,
    stiffnessGPa: 8.5,
    densityKgM3: 680,
    hasGrain: true,
    backBoard: "Birch veneer board",
    centsPerM2: 5_200,
  },
  oak: {
    name: "Solid oak",
    noun: "solid oak",
    summary: "The stiffest board we cut, so it takes the longest shelves.",
    thickness: 20,
    stiffnessGPa: 11,
    densityKgM3: 700,
    hasGrain: true,
    backBoard: "Oak veneer board",
    centsPerM2: 11_800,
  },
  walnut: {
    name: "Solid walnut",
    noun: "solid walnut",
    summary: "Dark, warm and strongly figured.",
    thickness: 20,
    stiffnessGPa: 10.5,
    densityKgM3: 640,
    hasGrain: true,
    backBoard: "Walnut veneer board",
    centsPerM2: 16_400,
  },
  mdf: {
    name: "Painted MDF",
    noun: "painted MDF",
    summary: "Flat colour with no grain. It bends sooner, so shelves stay short.",
    thickness: 19,
    stiffnessGPa: 3,
    densityKgM3: 750,
    hasGrain: false,
    backBoard: "Painted thin MDF",
    centsPerM2: 3_100,
  },
};

type Finish = {
  material: MaterialId;
  name: string;
  /** Flat colour for swatches and drawings, and the paint colour for MDF. */
  colour: string;
  /** Multiplied over the wood texture in 3D. White leaves the wood as it is. */
  stain: string;
  roughness: number;
  centsPerM2: number;
};

export const FINISHES = {
  "birch-clear": { material: "birch", name: "Clear matt", colour: "#dcbd8f", stain: "#ffffff", roughness: 0.62, centsPerM2: 1_400 },
  "birch-white": { material: "birch", name: "White oil", colour: "#e6d8c2", stain: "#f4f2f2", roughness: 0.7, centsPerM2: 1_700 },
  "birch-smoke": { material: "birch", name: "Smoke stain", colour: "#8b7b6a", stain: "#9b938c", roughness: 0.6, centsPerM2: 1_900 },
  "oak-natural": { material: "oak", name: "Natural oil", colour: "#c39a66", stain: "#ffffff", roughness: 0.58, centsPerM2: 1_600 },
  "oak-smoked": { material: "oak", name: "Smoked", colour: "#7d5a3a", stain: "#a3907f", roughness: 0.55, centsPerM2: 2_100 },
  "oak-black": { material: "oak", name: "Blackened", colour: "#35302d", stain: "#453f3d", roughness: 0.5, centsPerM2: 2_300 },
  "walnut-oiled": { material: "walnut", name: "Oiled", colour: "#735440", stain: "#ffffff", roughness: 0.52, centsPerM2: 1_800 },
  "mdf-chalk": { material: "mdf", name: "Chalk", colour: "#ece9e2", stain: "#ffffff", roughness: 0.55, centsPerM2: 2_400 },
  "mdf-sage": { material: "mdf", name: "Sage", colour: "#93a18a", stain: "#ffffff", roughness: 0.55, centsPerM2: 2_400 },
  "mdf-ochre": { material: "mdf", name: "Ochre", colour: "#cf962f", stain: "#ffffff", roughness: 0.55, centsPerM2: 2_400 },
  "mdf-brick": { material: "mdf", name: "Brick", colour: "#a5452f", stain: "#ffffff", roughness: 0.55, centsPerM2: 2_400 },
  "mdf-ink": { material: "mdf", name: "Ink", colour: "#2b3446", stain: "#ffffff", roughness: 0.5, centsPerM2: 2_400 },
} satisfies Record<string, Finish>;

export type FinishId = keyof typeof FINISHES;

export type BaseId = "plinth" | "legs" | "floor";

type Base = { name: string; height: number; summary: string };

export const BASES: Record<BaseId, Base> = {
  plinth: { name: "Plinth", height: 80, summary: "A recessed frame, 80 mm high" },
  legs: { name: "Steel legs", height: 120, summary: "Black steel, 120 mm high" },
  floor: { name: "On the floor", height: 0, summary: "Felt pads only" },
};

/** Sizes the workshop can handle. The upper limit is what one sheet yields in one piece. */
export const LIMITS = {
  width: { min: 300, max: 2400 },
  height: { min: 300, max: 2400 },
  depth: { min: 200, max: 600 },
  columns: 8,
  compartmentsPerColumn: 10,
  /** Below these sizes a compartment cannot be assembled or used. */
  clearWidth: 150,
  clearHeight: 100,
} as const;

export const BACK_THICKNESS = 8;
export const DRAWER_BOX_THICKNESS = 12;
export const DRAWER_BOTTOM_THICKNESS = 9;
/** Gap around an inset door or drawer front. */
export const FRONT_GAP = 3;
/** Space one drawer runner takes on each side of the box. */
export const RUNNER_CLEARANCE = 13;
export const RUNNER_LENGTHS = [250, 300, 350, 400, 450, 500, 550] as const;
export const WIDEST_DOOR_LEAF = 600;

export const RATES = {
  /** Offcuts and saw kerf added to every board. */
  waste: 0.15,
  backCentsPerM2: 2_600,
  drawerBoxCentsPerM2: 3_400,
  workshopSetup: 8_500,
  workshopPerPart: 420,
  workshopPerDrawer: 2_800,
  workshopPerDoor: 1_900,
  hinge: 390,
  runnerPair: 2_150,
  knob: 850,
  leg: 1_450,
  feltPad: 60,
  joint: 45,
  wallStrap: 900,
} as const;
