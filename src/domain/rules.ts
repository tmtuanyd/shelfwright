import { BASES, LIMITS, RUNNER_LENGTHS, WIDEST_DOOR_LEAF, type Material } from "./catalog";
import {
  allCompartments,
  clearHeightTotal,
  compartmentAt,
  materialOf,
  sameRef,
  smallestHeight,
  smallestWidth,
  type Column,
  type CompartmentRef,
  type Design,
  type Dimension,
  type Front,
} from "./design";
import {
  addBacks,
  evenColumns,
  evenShelves,
  removeColumn,
  removeShelf,
  setDepth,
  setFront,
  setHeight,
  splitColumn,
} from "./edit";

/** A size limit together with the reason a customer would accept. */
export type Limit = { mm: number; why: string };
export type Range = { min: Limit; max: Limit };

export type Issue = {
  id: string;
  /** A blocker stops the order. Advice is only shown. */
  severity: "blocker" | "advice";
  title: string;
  why: string;
  where: CompartmentRef | null;
  /** A ready-made design that resolves the issue. */
  fix: { label: string; design: Design } | null;
};

/** A shelf full of books: about 100 kg on every square metre. */
const SHELF_LOAD_PA = 100 * 9.81;
/** The eye notices a sag of about one part in 250. */
const SAG_LIMIT = 1 / 250;
/** Boards under constant load keep bending for years, by roughly half as much again. */
const CREEP = 1.5;

/**
 * Longest shelf that stays flat, from the formula for an evenly loaded beam resting on both
 * ends: sag / span = 5 q L^3 / (32 E t^3). Shelf depth cancels out. Rounded down to 10 mm.
 */
export function longestSpan(material: Material): number {
  const thickness = material.thickness / 1000;
  const stiffness = material.stiffnessGPa * 1e9;
  const spanCubed = (32 * stiffness * thickness ** 3 * SAG_LIMIT) / (5 * SHELF_LOAD_PA * CREEP);
  return Math.floor((Math.cbrt(spanCubed) * 1000) / 10) * 10;
}

const FRONT_LIMITS = {
  door: { minWidth: 200, minHeight: 200, maxHeight: 1800 },
  drawer: { minWidth: 250, maxWidth: 900, minHeight: 120, maxHeight: 400, minDepth: 300 },
} as const;

/** Taller than this, a unit needs backs to stop it swaying sideways. */
const SWAY_HEIGHT = 900;
const COLUMNS_PER_BACK = 3;
const TIPPING_RATIO = 8;
const WALL_STRAP_HEIGHT = 900;
const HIGHEST_DRAWER = 1400;

function tightestMin(limits: Limit[]): Limit {
  return limits.reduce((tightest, limit) => (limit.mm > tightest.mm ? limit : tightest));
}

function tightestMax(limits: Limit[]): Limit {
  return limits.reduce((tightest, limit) => (limit.mm < tightest.mm ? limit : tightest));
}

/** How wide this column may be, given its material and what is fitted in it. */
export function columnWidthRange(design: Design, column: Column): Range {
  const material = materialOf(design);
  const span = longestSpan(material);
  const fronts = new Set(column.compartments.map((compartment) => compartment.front));
  const min: Limit[] = [{ mm: LIMITS.clearWidth, why: `Compartments narrower than ${LIMITS.clearWidth} mm cannot be assembled.` }];
  const max: Limit[] = [
    { mm: span, why: `A ${material.thickness} mm ${material.noun} shelf sags under books beyond ${span} mm.` },
  ];
  if (fronts.has("door")) {
    min.push({ mm: FRONT_LIMITS.door.minWidth, why: `Doors need at least ${FRONT_LIMITS.door.minWidth} mm of width.` });
  }
  if (fronts.has("drawer")) {
    const { minWidth, maxWidth } = FRONT_LIMITS.drawer;
    min.push({ mm: minWidth, why: `Drawers need at least ${minWidth} mm of width.` });
    max.push({ mm: maxWidth, why: `Drawers wider than ${maxWidth} mm jam on their runners.` });
  }
  return { min: tightestMin(min), max: tightestMax(max) };
}

/** How high a compartment with this front may be. */
export function compartmentHeightRange(design: Design, front: Front): Range {
  const min: Limit[] = [{ mm: LIMITS.clearHeight, why: `A compartment lower than ${LIMITS.clearHeight} mm is hard to reach into.` }];
  const max: Limit[] = [{ mm: clearHeightTotal(design, 1), why: "That is the full height of the unit." }];
  if (front !== "open") {
    const { minHeight, maxHeight } = FRONT_LIMITS[front];
    const names = front === "door" ? "Doors" : "Drawers";
    const problem = front === "door" ? "warp over the years" : "get too heavy to pull";
    min.push({ mm: minHeight, why: `${names} need at least ${minHeight} mm of height.` });
    max.push({ mm: maxHeight, why: `${names} higher than ${maxHeight} mm ${problem}.` });
  }
  return { min: tightestMin(min), max: tightestMax(max) };
}

/** How far the outside size can go with the present layout. */
export function dimensionRange(design: Design, dimension: Dimension): Range {
  const { min, max } = LIMITS[dimension];
  switch (dimension) {
    case "width": {
      const smallest = smallestWidth(design);
      const why =
        smallest > min ? `${design.columns.length} columns need at least ${smallest} mm. Remove one to go narrower.` : `${min} mm is the narrowest unit we make.`;
      return { min: { mm: smallest, why }, max: { mm: max, why: `The top is one board, and a sheet gives ${max} mm at most.` } };
    }
    case "height": {
      const smallest = smallestHeight(design);
      const why = smallest > min ? `These shelves need at least ${smallest} mm. Remove one to go lower.` : `${min} mm is the lowest unit we make.`;
      return { min: { mm: smallest, why }, max: { mm: max, why: `The uprights are one board, and a sheet gives ${max} mm at most.` } };
    }
    case "depth": {
      const hasDrawer = allCompartments(design).some(({ compartment }) => compartment.front === "drawer");
      const smallest: Limit = hasDrawer
        ? { mm: FRONT_LIMITS.drawer.minDepth, why: `Drawers need a unit at least ${FRONT_LIMITS.drawer.minDepth} mm deep.` }
        : { mm: min, why: `Below ${min} mm even a paperback hangs over the edge.` };
      return { min: smallest, max: { mm: max, why: `Beyond ${max} mm you cannot reach the back.` } };
    }
  }
}

/** Why a front cannot go into this compartment, or null when it can. */
export function frontProblem(design: Design, ref: CompartmentRef, front: Front): string | null {
  if (front === "open") return null;
  const column = design.columns[ref.column];
  const compartment = compartmentAt(design, ref);
  if (!column || !compartment) return null;
  const { minDepth } = FRONT_LIMITS.drawer;
  if (front === "drawer" && design.depth < minDepth) return `Drawers need a unit at least ${minDepth} mm deep.`;

  const withFront = setFront(design, ref, front).columns[ref.column] ?? column;
  return outside(column.width, columnWidthRange(design, withFront)) ?? outside(compartment.height, compartmentHeightRange(design, front));
}

function outside(mm: number, range: Range): string | null {
  if (mm < range.min.mm) return range.min.why;
  if (mm > range.max.mm) return range.max.why;
  return null;
}

export function doorLeaves(clearWidth: number): 1 | 2 {
  return clearWidth > WIDEST_DOOR_LEAF ? 2 : 1;
}

/** The longest standard runner that fits behind the drawer front. */
export function runnerLength(design: Design): number {
  const room = design.depth - materialOf(design).thickness - 10;
  return RUNNER_LENGTHS.findLast((length) => length <= room) ?? RUNNER_LENGTHS[0];
}

export function needsWallStrap(design: Design): boolean {
  return design.height > WALL_STRAP_HEIGHT;
}

function backsNeeded(design: Design): number {
  return design.height > SWAY_HEIGHT ? Math.ceil(design.columns.length / COLUMNS_PER_BACK) : 0;
}

/** Candidate fixes are only worked out when asked for, since checking a fix finds issues again. */
type FoundIssue = Omit<Issue, "fix"> & { candidates: () => { label: string; design: Design }[] };

function findIssues(design: Design): FoundIssue[] {
  const issues: FoundIssue[] = [];

  design.columns.forEach((column, columnIndex) => {
    const range = columnWidthRange(design, column);
    const why = outside(column.width, range);
    if (!why) return;
    const tooWide = column.width > range.max.mm;
    const pieces = Math.ceil(column.width / range.max.mm);
    issues.push({
      id: `column-${columnIndex}-width`,
      severity: "blocker",
      title: `Column ${columnIndex + 1} is too ${tooWide ? "wide" : "narrow"} at ${column.width} mm`,
      why,
      where: { column: columnIndex, row: 0 },
      candidates: () =>
        tooWide
        ? [
            { label: "Even out the columns", design: evenColumns(design) },
            { label: `Split it into ${pieces}`, design: splitColumn(design, columnIndex, pieces) },
          ]
        : [
            { label: "Even out the columns", design: evenColumns(design) },
            { label: "Remove the column", design: removeColumn(design, columnIndex) },
          ],
    });
  });

  for (const { ref, compartment } of allCompartments(design)) {
    const range = compartmentHeightRange(design, compartment.front);
    const why = outside(compartment.height, range);
    if (!why) continue;
    issues.push({
      id: `compartment-${ref.column}-${ref.row}-height`,
      severity: "blocker",
      title: `This ${compartment.front === "open" ? "compartment" : compartment.front} is too ${compartment.height > range.max.mm ? "high" : "low"} at ${compartment.height} mm`,
      why,
      where: ref,
      candidates: () => [
        { label: "Even out the shelves", design: evenShelves(design, ref.column) },
        { label: "Remove a shelf", design: removeShelf(design, ref) },
        { label: "Leave it open", design: setFront(design, ref, "open") },
      ],
    });
  }

  const depth = dimensionRange(design, "depth");
  if (design.depth < depth.min.mm) {
    issues.push({
      id: "depth",
      severity: "blocker",
      title: `${design.depth} mm is too shallow`,
      why: depth.min.why,
      where: null,
      candidates: () => [{ label: `Make it ${depth.min.mm} mm deep`, design: setDepth(design, depth.min.mm) }],
    });
  }

  if (design.height / design.depth > TIPPING_RATIO) {
    const depthNeeded = Math.ceil(design.height / TIPPING_RATIO / 10) * 10;
    issues.push({
      id: "tipping",
      severity: "blocker",
      title: "Too tall for its depth",
      why: `Above ${TIPPING_RATIO} times its depth a unit tips over too easily, even strapped to a wall.`,
      where: null,
      candidates: () => [
        { label: `Make it ${depthNeeded} mm deep`, design: setDepth(design, depthNeeded) },
        { label: "Lower it", design: setHeight(design, design.depth * TIPPING_RATIO) },
      ],
    });
  } else if (needsWallStrap(design)) {
    issues.push({
      id: "wall-strap",
      severity: "advice",
      title: "Fix this one to the wall",
      why: `Units above ${WALL_STRAP_HEIGHT} mm come with a wall strap. Use it, above all with children around.`,
      where: null,
      candidates: () => [],
    });
  }

  const backs = allCompartments(design).filter(({ compartment }) => compartment.back).length;
  const needed = backsNeeded(design);
  if (backs < needed) {
    const missing = needed - backs;
    issues.push({
      id: "sway",
      severity: "blocker",
      title: "It would sway sideways",
      why: `Above ${SWAY_HEIGHT} mm the frame needs a back panel for every ${COLUMNS_PER_BACK} columns to stay square.`,
      where: null,
      candidates: () => [{ label: missing === 1 ? "Add a back" : `Add ${missing} backs`, design: addBacks(design, missing) }],
    });
  }

  const highDrawer = allCompartments(design).find(
    ({ ref, compartment }) => compartment.front === "drawer" && compartmentFloor(design, ref) > HIGHEST_DRAWER,
  );
  if (highDrawer) {
    issues.push({
      id: "high-drawer",
      severity: "advice",
      title: "A drawer sits above eye level",
      why: `From ${HIGHEST_DRAWER} mm up most people cannot see into a drawer. A door works better there.`,
      where: highDrawer.ref,
      candidates: () => [],
    });
  }
  return issues;
}

/** Height of the compartment's floor above the ground. */
function compartmentFloor(design: Design, ref: CompartmentRef): number {
  const { thickness } = materialOf(design);
  const below = design.columns[ref.column]?.compartments.slice(0, ref.row) ?? [];
  return below.reduce((y, compartment) => y + compartment.height + thickness, BASES[design.base].height + thickness);
}

/**
 * Every problem and piece of advice for a design. A fix is offered only after running the
 * rules on its result: it must clear its own issue without adding another blocker.
 */
export function checkDesign(design: Design): Issue[] {
  const found = findIssues(design);
  const blockersNow = countBlockers(found);
  return found.map(({ candidates, ...issue }) => {
    const fix = candidates().find((candidate) => {
      const after = findIssues(candidate.design);
      return countBlockers(after) < blockersNow && !after.some((other) => other.id === issue.id);
    });
    return { ...issue, fix: fix ?? null };
  });
}

function countBlockers(issues: Pick<Issue, "severity">[]): number {
  return issues.filter((issue) => issue.severity === "blocker").length;
}

export function isBuildable(design: Design): boolean {
  return countBlockers(findIssues(design)) === 0;
}

export function issuesAt(issues: Issue[], ref: CompartmentRef): Issue[] {
  return issues.filter((issue) => issue.where && sameRef(issue.where, ref));
}
