import { clamp, mapNonEmpty, type CompartmentRef, type Design } from "./design";
import { columnWidthRange, compartmentHeightRange, type Limit, type Range } from "./rules";

/** A board the customer can slide: an upright between two columns, or a shelf. */
export type Board =
  | { kind: "divider"; /** The column to its left. */ column: number }
  | { kind: "shelf"; /** The compartment under it. */ below: CompartmentRef };

export type Travel = {
  /** Clear size on the near side of the board: to its left, or below it. */
  size: number;
  range: Range;
};

export type Move = {
  design: Design;
  /** The limit that stopped the board short of where it was asked to go. */
  stoppedBy: Limit | null;
};

/** Where a board is now and how far it can slide, or null when there is no such board. */
export function boardTravel(design: Design, board: Board): Travel | null {
  switch (board.kind) {
    case "divider": {
      const near = design.columns[board.column];
      const far = design.columns[board.column + 1];
      if (!near || !far) return null;
      const range = sharedRange(near.width, columnWidthRange(design, near), far.width, columnWidthRange(design, far));
      return { size: near.width, range };
    }
    case "shelf": {
      const column = design.columns[board.below.column];
      const near = column?.compartments[board.below.row];
      const far = column?.compartments[board.below.row + 1];
      if (!near || !far) return null;
      const range = sharedRange(
        near.height,
        compartmentHeightRange(design, near.front),
        far.height,
        compartmentHeightRange(design, far.front),
      );
      return { size: near.height, range };
    }
  }
}

/**
 * Two neighbours share a fixed space, so the far side's limits also bind the near side.
 * A size that is already out of bounds may stay where it is, but cannot get worse.
 */
function sharedRange(near: number, nearRange: Range, far: number, farRange: Range): Range {
  const total = near + far;
  const minFromFar: Limit = { mm: total - farRange.max.mm, why: farRange.max.why };
  const maxFromFar: Limit = { mm: total - farRange.min.mm, why: farRange.min.why };
  const min = minFromFar.mm > nearRange.min.mm ? minFromFar : nearRange.min;
  const max = maxFromFar.mm < nearRange.max.mm ? maxFromFar : nearRange.max;
  return { min: { ...min, mm: Math.min(min.mm, near) }, max: { ...max, mm: Math.max(max.mm, near) } };
}

/** Slides a board so that its near side measures `size`, or as close as the rules allow. */
export function moveBoard(design: Design, board: Board, size: number): Move {
  const travel = boardTravel(design, board);
  if (!travel) return { design, stoppedBy: null };
  const wanted = Math.round(size);
  const { min, max } = travel.range;
  const reached = clamp(wanted, min.mm, max.mm);
  const stoppedBy = wanted < min.mm ? min : wanted > max.mm ? max : null;
  return { design: shift(design, board, reached - travel.size), stoppedBy };
}

function shift(design: Design, board: Board, by: number): Design {
  if (by === 0) return design;
  switch (board.kind) {
    case "divider":
      return {
        ...design,
        columns: mapNonEmpty(design.columns, (column, index) => {
          if (index === board.column) return { ...column, width: column.width + by };
          if (index === board.column + 1) return { ...column, width: column.width - by };
          return column;
        }),
      };
    case "shelf":
      return {
        ...design,
        columns: mapNonEmpty(design.columns, (column, index) => {
          if (index !== board.below.column) return column;
          return {
            ...column,
            compartments: mapNonEmpty(column.compartments, (compartment, row) => {
              if (row === board.below.row) return { ...compartment, height: compartment.height + by };
              if (row === board.below.row + 1) return { ...compartment, height: compartment.height - by };
              return compartment;
            }),
          };
        }),
      };
  }
}

/** Types an exact width for a column. Its neighbour gives or takes the difference. */
export function resizeColumn(design: Design, column: number, width: number): Move {
  const isLast = column === design.columns.length - 1;
  if (!isLast) return moveBoard(design, { kind: "divider", column }, width);
  const left = design.columns[column - 1];
  const own = design.columns[column];
  if (!left || !own) return { design, stoppedBy: null };
  return moveBoard(design, { kind: "divider", column: column - 1 }, left.width + own.width - Math.round(width));
}

/** Types an exact height for a compartment. Its neighbour gives or takes the difference. */
export function resizeCompartment(design: Design, ref: CompartmentRef, height: number): Move {
  const compartments = design.columns[ref.column]?.compartments ?? [];
  const isTop = ref.row === compartments.length - 1;
  if (!isTop) return moveBoard(design, { kind: "shelf", below: ref }, height);
  const below = compartments[ref.row - 1];
  const own = compartments[ref.row];
  if (!below || !own) return { design, stoppedBy: null };
  return moveBoard(design, { kind: "shelf", below: { ...ref, row: ref.row - 1 } }, below.height + own.height - Math.round(height));
}
