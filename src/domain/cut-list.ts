import { BASES, MATERIALS } from "./catalog";
import { allCompartments, materialOf, type Design } from "./design";
import { cutSize, type Part, type Stock, type Unit } from "./parts";
import { needsWallStrap, runnerLength } from "./rules";

export type CutListRow = {
  name: string;
  quantity: number;
  length: number;
  width: number;
  thickness: number;
  material: string;
  grain: "along the length" | "none";
};

export type HardwareRow = { name: string; quantity: number; use: string };

function stockName(design: Design, stock: Stock): string {
  switch (stock) {
    case "main":
      return materialOf(design).name;
    case "back":
      return materialOf(design).backBoard;
    case "drawer-box":
      return MATERIALS.birch.name;
  }
}

/** The order a workshop reads: frame first, then what goes into it, then the base. */
const READING_ORDER: Part["role"][] = [
  "top",
  "bottom",
  "upright",
  "shelf",
  "back",
  "door",
  "drawer-front",
  "drawer-side",
  "drawer-end",
  "drawer-bottom",
  "plinth",
];

/** Identical boards become one row. Within a kind of part, the longest come first. */
export function cutList(design: Design, unit: Unit): CutListRow[] {
  const rows = new Map<string, CutListRow>();
  const sorted = unit.parts.toSorted(
    (a, b) => READING_ORDER.indexOf(a.role) - READING_ORDER.indexOf(b.role) || cutSize(b).length - cutSize(a).length,
  );
  for (const part of sorted) {
    const row = toRow(design, part);
    const key = [row.name, row.length, row.width, row.thickness, row.material].join("|");
    const same = rows.get(key);
    if (same) same.quantity += 1;
    else rows.set(key, row);
  }
  return [...rows.values()];
}

function toRow(design: Design, part: Part): CutListRow {
  const hasGrain = part.stock === "drawer-box" || materialOf(design).hasGrain;
  return {
    name: part.name,
    quantity: 1,
    ...cutSize(part),
    material: stockName(design, part.stock),
    grain: hasGrain ? "along the length" : "none",
  };
}

export type FittingCounts = {
  doors: number;
  drawers: number;
  hinges: number;
  knobs: number;
  legs: number;
  feltPads: number;
  joints: number;
  wallStraps: number;
};

/** Doors above this height get a third hinge. */
const TALL_DOOR = 1000;

export function countFittings(design: Design, unit: Unit): FittingCounts {
  const doors = unit.parts.filter((part) => part.role === "door");
  const joinedBoards = unit.parts.filter((part) => part.role === "upright" || part.role === "shelf").length;
  return {
    doors: doors.length,
    drawers: allCompartments(design).filter(({ compartment }) => compartment.front === "drawer").length,
    hinges: doors.reduce((total, door) => total + (door.size.y > TALL_DOOR ? 3 : 2), 0),
    knobs: unit.fixtures.filter((fixture) => fixture.kind === "knob").length,
    legs: unit.fixtures.filter((fixture) => fixture.kind === "leg").length,
    feltPads: design.base === "legs" ? 0 : 2 * (design.columns.length + 1),
    joints: joinedBoards * 4,
    wallStraps: needsWallStrap(design) ? 1 : 0,
  };
}

export function hardwareList(design: Design, unit: Unit): HardwareRow[] {
  const count = countFittings(design, unit);
  const rows: HardwareRow[] = [
    { name: "Dowel and cam joint", quantity: count.joints, use: "Uprights and shelves" },
    { name: "Concealed hinge", quantity: count.hinges, use: "Doors" },
    { name: `Soft-close runner pair, ${runnerLength(design)} mm`, quantity: count.drawers, use: "Drawers" },
    { name: "Turned steel knob", quantity: count.knobs, use: "Doors and drawers" },
    { name: `Steel leg, ${BASES.legs.height} mm`, quantity: count.legs, use: "Base" },
    { name: "Felt pad", quantity: count.feltPads, use: "Under the base" },
    { name: "Wall strap set", quantity: count.wallStraps, use: "Stops the unit tipping" },
  ];
  return rows.filter((row) => row.quantity > 0);
}

export function cutListCsv(rows: CutListRow[]): string {
  return toCsv(
    ["Part", "Quantity", "Length mm", "Width mm", "Thickness mm", "Material", "Grain"],
    rows.map((row) => [row.name, row.quantity, row.length, row.width, row.thickness, row.material, row.grain]),
  );
}

export function hardwareCsv(rows: HardwareRow[]): string {
  return toCsv(["Item", "Quantity", "Used for"], rows.map((row) => [row.name, row.quantity, row.use]));
}

function toCsv(header: string[], rows: (string | number)[][]): string {
  const cell = (value: string | number) => (/[",\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value));
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Weight of the boards in kilograms, without fittings. */
export function weightKg(design: Design, unit: Unit): number {
  const grams = unit.parts.reduce((total, part) => {
    const density = part.stock === "drawer-box" ? MATERIALS.birch.densityKgM3 : materialOf(design).densityKgM3;
    return total + (part.size.x * part.size.y * part.size.z * density) / 1_000_000;
  }, 0);
  return Math.round(grams / 1000);
}
