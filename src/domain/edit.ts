import { LIMITS, type BaseId, type FinishId } from "./catalog";
import {
  fit,
  isNonEmpty,
  mapNonEmpty,
  materialOf,
  type Column,
  type Compartment,
  type CompartmentRef,
  type Design,
  type Front,
} from "./design";

/*
 * Each edit takes a sound design and returns a sound design: the parts always add up to the
 * outside size. Whether the result should be built is for `checkDesign` to say.
 */

export function setWidth(design: Design, width: number): Design {
  return fit({ ...design, width });
}

export function setHeight(design: Design, height: number): Design {
  return fit({ ...design, height });
}

export function setDepth(design: Design, depth: number): Design {
  return fit({ ...design, depth });
}

export function setBase(design: Design, base: BaseId): Design {
  return fit({ ...design, base });
}

/** Boards differ in thickness, so a new material can shift the shelves by a few millimetres. */
export function setFinish(design: Design, finish: FinishId): Design {
  return fit({ ...design, finish });
}

function replaceColumn(design: Design, columnIndex: number, change: (column: Column) => Column): Design {
  return { ...design, columns: mapNonEmpty(design.columns, (column, index) => (index === columnIndex ? change(column) : column)) };
}

function replaceCompartments(design: Design, columnIndex: number, change: (current: Compartment[]) => Compartment[]): Design {
  return replaceColumn(design, columnIndex, (column) => {
    const compartments = change(column.compartments);
    return isNonEmpty(compartments) ? { ...column, compartments } : column;
  });
}

function replaceCompartment(design: Design, ref: CompartmentRef, change: Partial<Compartment>): Design {
  return replaceCompartments(design, ref.column, (compartments) =>
    compartments.map((compartment, row) => (row === ref.row ? { ...compartment, ...change } : compartment)),
  );
}

export function setFront(design: Design, ref: CompartmentRef, front: Front): Design {
  return replaceCompartment(design, ref, { front });
}

export function setBack(design: Design, ref: CompartmentRef, back: boolean): Design {
  return replaceCompartment(design, ref, { back });
}

export function setAllBacks(design: Design, back: boolean): Design {
  return {
    ...design,
    columns: mapNonEmpty(design.columns, (column) => ({
      ...column,
      compartments: mapNonEmpty(column.compartments, (compartment) => ({ ...compartment, back })),
    })),
  };
}

/** Adds backs from the bottom row up, spread across the columns. */
export function addBacks(design: Design, count: number): Design {
  const spots = design.columns
    .flatMap((column, columnIndex) => column.compartments.map((compartment, row) => ({ column: columnIndex, row, compartment })))
    .filter((spot) => !spot.compartment.back)
    .sort((a, b) => a.row - b.row || (a.column % 3) - (b.column % 3) || a.column - b.column);
  return spots.slice(0, count).reduce((next, spot) => setBack(next, spot, true), design);
}

export function canSplitColumn(design: Design, pieces: number): boolean {
  const count = design.columns.length + pieces - 1;
  const needed = count * LIMITS.clearWidth + (count + 1) * materialOf(design).thickness;
  return count <= LIMITS.columns && needed <= design.width;
}

/** Replaces one column by equal copies that fill the same space. */
export function splitColumn(design: Design, columnIndex: number, pieces: number): Design {
  const column = design.columns[columnIndex];
  if (!column || pieces < 2 || !canSplitColumn(design, pieces)) return design;
  const { thickness } = materialOf(design);
  const width = Math.max(1, (column.width - (pieces - 1) * thickness) / pieces);
  const copies = Array.from({ length: pieces }, () => ({ ...column, width }));
  const columns = [...design.columns.slice(0, columnIndex), ...copies, ...design.columns.slice(columnIndex + 1)];
  return isNonEmpty(columns) ? fit({ ...design, columns }) : design;
}

/** The neighbour on the left, or on the right for the first column, takes over the space. */
export function removeColumn(design: Design, columnIndex: number): Design {
  const removed = design.columns[columnIndex];
  const rest = design.columns.filter((_, index) => index !== columnIndex);
  if (!removed || !isNonEmpty(rest)) return design;
  const heir = Math.max(0, columnIndex - 1);
  const width = removed.width + materialOf(design).thickness;
  return fit({ ...design, columns: mapNonEmpty(rest, (column, index) => (index === heir ? { ...column, width: column.width + width } : column)) });
}

/** Adds columns by splitting the widest, removes them from the right, then evens them out. */
export function setColumnCount(design: Design, count: number): Design {
  let next = design;
  while (next.columns.length < count && canSplitColumn(next, 2)) {
    const widest = Math.max(...next.columns.map((column) => column.width));
    next = splitColumn(next, next.columns.findIndex((column) => column.width === widest), 2);
  }
  while (next.columns.length > Math.max(1, count)) next = removeColumn(next, next.columns.length - 1);
  return evenColumns(next);
}

export function evenColumns(design: Design): Design {
  return fit({ ...design, columns: mapNonEmpty(design.columns, (column) => ({ ...column, width: 1 })) });
}

export function evenShelves(design: Design, columnIndex: number): Design {
  return fit(replaceCompartments(design, columnIndex, (compartments) => compartments.map((compartment) => ({ ...compartment, height: 1 }))));
}

export function canAddShelf(design: Design, ref: CompartmentRef): boolean {
  const compartment = design.columns[ref.column]?.compartments[ref.row];
  const count = design.columns[ref.column]?.compartments.length ?? 0;
  if (!compartment || count >= LIMITS.compartmentsPerColumn) return false;
  return compartment.height >= 2 * LIMITS.clearHeight + materialOf(design).thickness;
}

/** Puts a shelf halfway up a compartment. Both halves keep its front and back. */
export function addShelf(design: Design, ref: CompartmentRef): Design {
  if (!canAddShelf(design, ref)) return design;
  const { thickness } = materialOf(design);
  return replaceCompartments(design, ref.column, (compartments) =>
    compartments.flatMap((compartment, row) => {
      if (row !== ref.row) return [compartment];
      const lower = Math.floor((compartment.height - thickness) / 2);
      return [
        { ...compartment, height: lower },
        { ...compartment, height: compartment.height - thickness - lower },
      ];
    }),
  );
}

/** Takes out the shelf above a compartment, or the one below when it is the top one. */
export function removeShelf(design: Design, ref: CompartmentRef): Design {
  const { thickness } = materialOf(design);
  return replaceCompartments(design, ref.column, (compartments) => {
    const lowerRow = Math.min(ref.row, compartments.length - 2);
    const lower = compartments[lowerRow];
    const upper = compartments[lowerRow + 1];
    const kept = compartments[ref.row];
    if (!lower || !upper || !kept) return compartments;
    const merged = { ...kept, height: lower.height + thickness + upper.height };
    return [...compartments.slice(0, lowerRow), merged, ...compartments.slice(lowerRow + 2)];
  });
}

/** Gives every column the same shelves and fronts as this one. */
export function copyColumnToAll(design: Design, columnIndex: number): Design {
  const source = design.columns[columnIndex];
  if (!source) return design;
  return { ...design, columns: mapNonEmpty(design.columns, (column) => ({ ...column, compartments: source.compartments })) };
}
