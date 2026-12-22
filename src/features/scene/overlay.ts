import type { RefObject } from "react";

/** A point on the front of the unit, in millimetres from its bottom left corner. */
export type FrontPoint = { x: number; y: number };

/**
 * The link between the canvas and the page elements laid over it. The canvas moves every child
 * of `layerRef` to the point named in its data-x and data-y, on each frame it draws, and
 * publishes the way back from a pointer position to a point on the unit.
 */
export type Overlay = {
  layerRef: RefObject<HTMLDivElement | null>;
  locateRef: RefObject<((clientX: number, clientY: number) => FrontPoint | null) | null>;
};
