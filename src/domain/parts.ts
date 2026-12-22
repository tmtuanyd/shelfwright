import {
  BACK_THICKNESS,
  BASES,
  DRAWER_BOTTOM_THICKNESS,
  DRAWER_BOX_THICKNESS,
  FRONT_GAP,
  RUNNER_CLEARANCE,
} from "./catalog";
import { materialOf, type Column, type Compartment, type CompartmentRef, type Design } from "./design";
import { doorLeaves, runnerLength } from "./rules";

export type Axis = "x" | "y" | "z";
export type Vec3 = { x: number; y: number; z: number };

export type PartRole =
  | "upright"
  | "top"
  | "bottom"
  | "shelf"
  | "back"
  | "door"
  | "drawer-front"
  | "drawer-side"
  | "drawer-end"
  | "drawer-bottom"
  | "plinth";

/** Which stack of boards a part is cut from. */
export type Stock = "main" | "back" | "drawer-box";

export type Motion =
  | { kind: "fixed" }
  /** Swings about a vertical hinge line. */
  | { kind: "swing"; hinge: { x: number; z: number }; direction: 1 | -1 }
  | { kind: "slide"; distance: number };

/**
 * One board. Position is its centre, in millimetres from the bottom left back corner of the
 * unit: x to the right, y up, z towards the room.
 */
export type Part = {
  id: string;
  role: PartRole;
  name: string;
  stock: Stock;
  size: Vec3;
  position: Vec3;
  /** Direction the wood grain runs, which is also the length on the cut list. */
  grain: Axis;
  /** Direction through the thickness of the board. */
  normal: Axis;
  motion: Motion;
  compartment: CompartmentRef | null;
};

export type Fixture = {
  id: string;
  kind: "knob" | "leg";
  position: Vec3;
  motion: Motion;
  compartment: CompartmentRef | null;
};

/** The open space of a compartment, used for picking and for placing objects. */
export type Opening = { ref: CompartmentRef; compartment: Compartment; size: Vec3; position: Vec3 };

export type Unit = { parts: Part[]; fixtures: Fixture[]; openings: Opening[] };

const FIXED: Motion = { kind: "fixed" };
const PLINTH_SETBACK = 40;
const LEG_INSET = 60;
const LEG_SPACING = 900;

/** Works out every board and fitting of a design. The 3D view, price and cut list all read this. */
export function buildUnit(design: Design): Unit {
  const { thickness } = materialOf(design);
  const { width, height, depth } = design;
  const baseHeight = BASES[design.base].height;
  const sideHeight = height - baseHeight - 2 * thickness;
  const middle = depth / 2;

  const board = (part: Pick<Part, "id" | "role" | "name" | "size" | "position" | "grain" | "normal">): Part => ({
    ...part,
    stock: "main",
    motion: FIXED,
    compartment: null,
  });

  const parts: Part[] = [
    board({ id: "bottom", role: "bottom", name: "Bottom", size: { x: width, y: thickness, z: depth }, position: { x: width / 2, y: baseHeight + thickness / 2, z: middle }, grain: "x", normal: "y" }),
    board({ id: "top", role: "top", name: "Top", size: { x: width, y: thickness, z: depth }, position: { x: width / 2, y: height - thickness / 2, z: middle }, grain: "x", normal: "y" }),
  ];
  const upright = (index: number, x: number): Part =>
    board({
      id: `upright-${index}`,
      role: "upright",
      name: "Upright",
      size: { x: thickness, y: sideHeight, z: depth },
      position: { x: x + thickness / 2, y: baseHeight + thickness + sideHeight / 2, z: middle },
      grain: "y",
      normal: "x",
    });

  const fixtures: Fixture[] = baseFixtures(design);
  const openings: Opening[] = [];
  parts.push(upright(0, 0), ...plinth(design));

  let left = thickness;
  design.columns.forEach((column, columnIndex) => {
    let floor = baseHeight + thickness;
    column.compartments.forEach((compartment, row) => {
      const ref = { column: columnIndex, row };
      const space: Space = { ref, left, floor, column, compartment };
      openings.push({
        ref,
        compartment,
        size: { x: column.width, y: compartment.height, z: depth },
        position: { x: left + column.width / 2, y: floor + compartment.height / 2, z: middle },
      });
      if (compartment.back) parts.push(back(space));
      const fitted = fitFront(design, space);
      parts.push(...fitted.parts);
      fixtures.push(...fitted.fixtures);

      const ceiling = floor + compartment.height;
      if (row < column.compartments.length - 1) {
        parts.push({
          ...board({
            id: `shelf-${columnIndex}-${row}`,
            role: "shelf",
            name: "Shelf",
            size: { x: column.width, y: thickness, z: depth },
            position: { x: left + column.width / 2, y: ceiling + thickness / 2, z: middle },
            grain: "x",
            normal: "y",
          }),
          compartment: ref,
        });
      }
      floor = ceiling + thickness;
    });
    left += column.width;
    parts.push(upright(columnIndex + 1, left));
    left += thickness;
  });
  return { parts, fixtures, openings };
}

/** A compartment and the position of its bottom left corner. */
type Space = { ref: CompartmentRef; left: number; floor: number; column: Column; compartment: Compartment };

function key({ ref }: Space): string {
  return `${ref.column}-${ref.row}`;
}

function back(space: Space): Part {
  const { width } = space.column;
  const { height } = space.compartment;
  return {
    id: `back-${key(space)}`,
    role: "back",
    name: "Back",
    stock: "back",
    size: { x: width, y: height, z: BACK_THICKNESS },
    position: { x: space.left + width / 2, y: space.floor + height / 2, z: BACK_THICKNESS / 2 },
    grain: "y",
    normal: "z",
    motion: FIXED,
    compartment: space.ref,
  };
}

function fitFront(design: Design, space: Space): Pick<Unit, "parts" | "fixtures"> {
  switch (space.compartment.front) {
    case "open":
      return { parts: [], fixtures: [] };
    case "door":
      return doors(design, space);
    case "drawer":
      return drawer(design, space);
  }
}

function doors(design: Design, space: Space): Pick<Unit, "parts" | "fixtures"> {
  const { thickness } = materialOf(design);
  const leaves = doorLeaves(space.column.width);
  const leafWidth = Math.floor((space.column.width - (leaves + 1) * FRONT_GAP) / leaves);
  const leafHeight = space.compartment.height - 2 * FRONT_GAP;
  const y = space.floor + space.compartment.height / 2;
  const z = design.depth - thickness / 2;
  const right = space.left + space.column.width;

  // Knobs go where the hand is: near the top of a low door, near the bottom of a high one.
  const isLow = y < 900;
  const knobY = leafHeight < 400 ? y : isLow ? y + leafHeight / 2 - 90 : y - leafHeight / 2 + 90;

  const parts: Part[] = [];
  const fixtures: Fixture[] = [];
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const hingedLeft = leaf === 0;
    const x = hingedLeft ? space.left + FRONT_GAP + leafWidth / 2 : right - FRONT_GAP - leafWidth / 2;
    const motion: Motion = {
      kind: "swing",
      hinge: { x: hingedLeft ? x - leafWidth / 2 : x + leafWidth / 2, z: design.depth },
      direction: hingedLeft ? -1 : 1,
    };
    parts.push({
      id: `door-${key(space)}-${leaf}`,
      role: "door",
      name: "Door",
      stock: "main",
      size: { x: leafWidth, y: leafHeight, z: thickness },
      position: { x, y, z },
      grain: "y",
      normal: "z",
      motion,
      compartment: space.ref,
    });
    const knobX = hingedLeft ? x + leafWidth / 2 - 35 : x - leafWidth / 2 + 35;
    fixtures.push({ id: `knob-${key(space)}-${leaf}`, kind: "knob", position: { x: knobX, y: knobY, z: design.depth }, motion, compartment: space.ref });
  }
  return { parts, fixtures };
}

function drawer(design: Design, space: Space): Pick<Unit, "parts" | "fixtures"> {
  const { thickness } = materialOf(design);
  const length = runnerLength(design);
  const motion: Motion = { kind: "slide", distance: Math.round(length * 0.75) };
  const centreX = space.left + space.column.width / 2;
  const centreY = space.floor + space.compartment.height / 2;
  const frontWidth = space.column.width - 2 * FRONT_GAP;
  const frontHeight = space.compartment.height - 2 * FRONT_GAP;
  const boxWidth = space.column.width - 2 * RUNNER_CLEARANCE;
  const boxHeight = frontHeight - 40;
  const boxZ = design.depth - thickness - length / 2;
  const innerWidth = boxWidth - 2 * DRAWER_BOX_THICKNESS;

  const shared = { stock: "drawer-box", motion, compartment: space.ref } as const;
  const side = (hand: -1 | 1): Part => ({
    ...shared,
    id: `drawer-side-${key(space)}-${hand === -1 ? "left" : "right"}`,
    role: "drawer-side",
    name: "Drawer side",
    size: { x: DRAWER_BOX_THICKNESS, y: boxHeight, z: length },
    position: { x: centreX + (hand * (boxWidth - DRAWER_BOX_THICKNESS)) / 2, y: centreY, z: boxZ },
    grain: "z",
    normal: "x",
  });
  const end = (hand: -1 | 1): Part => ({
    ...shared,
    id: `drawer-end-${key(space)}-${hand === -1 ? "back" : "front"}`,
    role: "drawer-end",
    name: "Drawer end",
    size: { x: innerWidth, y: boxHeight, z: DRAWER_BOX_THICKNESS },
    position: { x: centreX, y: centreY, z: boxZ + (hand * (length - DRAWER_BOX_THICKNESS)) / 2 },
    grain: "x",
    normal: "z",
  });

  return {
    parts: [
      {
        ...shared,
        stock: "main",
        id: `drawer-front-${key(space)}`,
        role: "drawer-front",
        name: "Drawer front",
        size: { x: frontWidth, y: frontHeight, z: thickness },
        position: { x: centreX, y: centreY, z: design.depth - thickness / 2 },
        grain: "x",
        normal: "z",
      },
      side(-1),
      side(1),
      end(-1),
      end(1),
      {
        ...shared,
        id: `drawer-bottom-${key(space)}`,
        role: "drawer-bottom",
        name: "Drawer bottom",
        size: { x: innerWidth, y: DRAWER_BOTTOM_THICKNESS, z: length - 2 * DRAWER_BOX_THICKNESS },
        position: { x: centreX, y: centreY - boxHeight / 2 + DRAWER_BOTTOM_THICKNESS / 2 + 6, z: boxZ },
        grain: "x",
        normal: "y",
      },
    ],
    fixtures: [{ id: `knob-${key(space)}`, kind: "knob", position: { x: centreX, y: centreY, z: design.depth }, motion, compartment: space.ref }],
  };
}

/** A frame set back from the front, so toes fit under the unit. */
function plinth(design: Design): Part[] {
  if (design.base !== "plinth") return [];
  const { thickness } = materialOf(design);
  const height = BASES.plinth.height;
  const length = design.width - 2 * PLINTH_SETBACK;
  const endLength = design.depth - PLINTH_SETBACK - 2 * thickness;
  const shared = { role: "plinth", stock: "main", motion: FIXED, compartment: null } as const;
  const rail = (id: string, z: number): Part => ({
    ...shared,
    id: `plinth-${id}`,
    name: "Plinth rail",
    size: { x: length, y: height, z: thickness },
    position: { x: design.width / 2, y: height / 2, z },
    grain: "x",
    normal: "z",
  });
  const end = (id: string, x: number): Part => ({
    ...shared,
    id: `plinth-${id}`,
    name: "Plinth end",
    size: { x: thickness, y: height, z: endLength },
    position: { x, y: height / 2, z: thickness + endLength / 2 },
    grain: "z",
    normal: "x",
  });
  return [
    rail("back", thickness / 2),
    rail("front", design.depth - PLINTH_SETBACK - thickness / 2),
    end("left", PLINTH_SETBACK + thickness / 2),
    end("right", design.width - PLINTH_SETBACK - thickness / 2),
  ];
}

function baseFixtures(design: Design): Fixture[] {
  if (design.base !== "legs") return [];
  const span = design.width - 2 * LEG_INSET;
  const pairs = Math.ceil(span / LEG_SPACING) + 1;
  return Array.from({ length: pairs }, (_, pair) => LEG_INSET + (span * pair) / (pairs - 1)).flatMap((x, pair) =>
    [LEG_INSET, design.depth - LEG_INSET].map((z, side) => ({
      id: `leg-${pair}-${side}`,
      kind: "leg" as const,
      position: { x, y: BASES.legs.height / 2, z },
      motion: FIXED,
      compartment: null,
    })),
  );
}

/** Length along the grain, width across it, and thickness, as a saw operator reads them. */
export function cutSize(part: Part): { length: number; width: number; thickness: number } {
  const across = (["x", "y", "z"] as const).find((axis) => axis !== part.grain && axis !== part.normal) ?? part.grain;
  return { length: part.size[part.grain], width: part.size[across], thickness: part.size[part.normal] };
}

export function areaM2(part: Part): number {
  const { length, width } = cutSize(part);
  return (length * width) / 1_000_000;
}
