import { BASES, FINISHES, LIMITS, MATERIALS, type BaseId, type FinishId, type Material } from "./catalog";

export type NonEmpty<T> = [T, ...T[]];

export type Front = "open" | "door" | "drawer";

export type Compartment = {
  /** Clear height in millimetres, between the boards. */
  height: number;
  front: Front;
  back: boolean;
};

export type Column = {
  /** Clear width in millimetres, between the uprights. */
  width: number;
  /** From the bottom up. */
  compartments: NonEmpty<Compartment>;
};

/**
 * The one description of a shelving unit. The 3D view, rules, price and cut list are all
 * computed from it. Columns and shelves add up exactly to the outside size: `fit` keeps
 * that true after an edit, and `structureProblem` checks it on designs from outside.
 */
export type Design = {
  width: number;
  height: number;
  depth: number;
  base: BaseId;
  finish: FinishId;
  /** From left to right. */
  columns: NonEmpty<Column>;
};

export type CompartmentRef = { column: number; row: number };

export type Dimension = "width" | "height" | "depth";

export function materialOf(design: Pick<Design, "finish">): Material {
  return MATERIALS[FINISHES[design.finish].material];
}

/** `Array.map` that keeps the "at least one" guarantee. */
export function mapNonEmpty<T, U>(items: NonEmpty<T>, change: (item: T, index: number) => U): NonEmpty<U> {
  const [first, ...rest] = items;
  return [change(first, 0), ...rest.map((item, index) => change(item, index + 1))];
}

export function isNonEmpty<T>(items: T[]): items is NonEmpty<T> {
  return items.length > 0;
}

/** Width left for compartments once every upright is taken out. */
export function clearWidthTotal(design: Design): number {
  return design.width - (design.columns.length + 1) * materialOf(design).thickness;
}

/** Height left for compartments in a column with this many of them. */
export function clearHeightTotal(design: Design, compartmentCount: number): number {
  const { thickness } = materialOf(design);
  return design.height - BASES[design.base].height - (compartmentCount + 1) * thickness;
}

export function smallestWidth(design: Design): number {
  const count = design.columns.length;
  const needed = count * LIMITS.clearWidth + (count + 1) * materialOf(design).thickness;
  return Math.max(LIMITS.width.min, needed);
}

export function smallestHeight(design: Design): number {
  const most = Math.max(...design.columns.map((column) => column.compartments.length));
  const needed = BASES[design.base].height + most * LIMITS.clearHeight + (most + 1) * materialOf(design).thickness;
  return Math.max(LIMITS.height.min, needed);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Shares `total` whole millimetres in proportion to `weights`, giving nobody less than
 * `minimum`. Shares that would fall short are raised first and the others split what is left.
 */
export function distribute(weights: number[], total: number, minimum: number): number[] {
  const alreadyFits = sum(weights) === total && weights.every((weight) => Number.isInteger(weight) && weight >= minimum);
  if (alreadyFits) return weights;

  const raised = new Set<number>();
  let shares: number[];
  let tooSmall: number[];
  do {
    const freeTotal = total - raised.size * minimum;
    const freeWeight = sum(weights.filter((_, index) => !raised.has(index)));
    shares = weights.map((weight, index) => (raised.has(index) ? minimum : (freeTotal * weight) / freeWeight));
    tooSmall = shares.flatMap((share, index) => (share < minimum ? [index] : []));
    tooSmall.forEach((index) => raised.add(index));
  } while (tooSmall.length > 0);

  // Round down, then hand the leftover millimetres to the largest fractions.
  const whole = shares.map(Math.floor);
  const byFraction = shares.map((share, index) => ({ index, fraction: share - Math.floor(share) }));
  byFraction.sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  const leftover = total - sum(whole);
  for (const { index } of byFraction.slice(0, leftover)) whole[index] = (whole[index] ?? 0) + 1;
  return whole;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * Turns a draft into a design whose parts add up. The outside size is held to what is
 * possible, and columns and shelves are rescaled in proportion to fill it.
 */
export function fit(draft: Design): Design {
  const width = clamp(Math.round(draft.width), smallestWidth(draft), LIMITS.width.max);
  const height = clamp(Math.round(draft.height), smallestHeight(draft), LIMITS.height.max);
  const depth = clamp(Math.round(draft.depth), LIMITS.depth.min, LIMITS.depth.max);
  const sized = { ...draft, width, height, depth };

  const widths = distribute(draft.columns.map((column) => column.width), clearWidthTotal(sized), LIMITS.clearWidth);
  const columns = mapNonEmpty(draft.columns, (column, columnIndex) => {
    const heights = distribute(
      column.compartments.map((compartment) => compartment.height),
      clearHeightTotal(sized, column.compartments.length),
      LIMITS.clearHeight,
    );
    return {
      width: widths[columnIndex] ?? column.width,
      compartments: mapNonEmpty(column.compartments, (compartment, row) => ({
        ...compartment,
        height: heights[row] ?? compartment.height,
      })),
    };
  });
  return { ...sized, columns };
}

/** Says why a design from outside is not a real shelving unit, or null when it is sound. */
export function structureProblem(design: Design): string | null {
  for (const dimension of ["width", "height", "depth"] as const) {
    const { min, max } = LIMITS[dimension];
    // Written so that NaN fails too.
    const isInRange = design[dimension] >= min && design[dimension] <= max;
    if (!isInRange) {
      return `The ${dimension} must be between ${min} and ${max} mm.`;
    }
  }
  if (design.columns.length > LIMITS.columns) return `A unit can have at most ${LIMITS.columns} columns.`;
  if (design.columns.some((column) => column.width < LIMITS.clearWidth)) {
    return `Every column must be at least ${LIMITS.clearWidth} mm wide.`;
  }
  if (sum(design.columns.map((column) => column.width)) !== clearWidthTotal(design)) {
    return "The columns do not add up to the width of the unit.";
  }
  for (const { compartments } of design.columns) {
    if (compartments.length > LIMITS.compartmentsPerColumn) {
      return `A column can have at most ${LIMITS.compartmentsPerColumn} compartments.`;
    }
    if (compartments.some((compartment) => compartment.height < LIMITS.clearHeight)) {
      return `Every compartment must be at least ${LIMITS.clearHeight} mm high.`;
    }
    if (sum(compartments.map((compartment) => compartment.height)) !== clearHeightTotal(design, compartments.length)) {
      return "The shelves do not add up to the height of the unit.";
    }
  }
  return null;
}

export function compartmentAt(design: Design, ref: CompartmentRef): Compartment | null {
  return design.columns[ref.column]?.compartments[ref.row] ?? null;
}

export function allCompartments(design: Design): { ref: CompartmentRef; column: Column; compartment: Compartment }[] {
  return design.columns.flatMap((column, columnIndex) =>
    column.compartments.map((compartment, row) => ({ ref: { column: columnIndex, row }, column, compartment })),
  );
}

export function sameRef(a: CompartmentRef | null, b: CompartmentRef | null): boolean {
  return a?.column === b?.column && a?.row === b?.row;
}
