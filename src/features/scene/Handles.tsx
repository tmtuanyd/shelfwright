"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { CompartmentRef, Design } from "@/domain/design";
import { boardTravel, moveBoard, type Board, type Move } from "@/domain/move";
import { buildUnit, type Part } from "@/domain/parts";
import type { Overlay } from "./overlay";

type HandlesProps = {
  design: Design;
  selection: CompartmentRef | null;
  onPreview: (move: Move) => void;
  onCommit: () => void;
  onCancel: () => void;
} & Overlay;

type Placed = { board: Board; part: Part; label: string };

/** Snaps to whole centimetres, which is how people measure shelves. Hold Alt for single millimetres. */
const SNAP = 10;

/**
 * Grips for sliding boards. They are real buttons laid over the canvas, not meshes, so they
 * have a proper touch area, take keyboard focus, and a finger on them never scrolls the page.
 */
export function Handles({ design, selection, layerRef, locateRef, onPreview, onCommit, onCancel }: HandlesProps) {
  const placed = useMemo(() => placeHandles(design, buildUnit(design).parts, selection), [design, selection]);
  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0 overflow-hidden">
      {placed.map(({ board, part, label }) => (
        <div key={part.id} data-x={part.position.x} data-y={part.position.y} className="absolute top-0 left-0">
          <Handle design={design} board={board} label={label} locateRef={locateRef} onPreview={onPreview} onCommit={onCommit} onCancel={onCancel} />
        </div>
      ))}
    </div>
  );
}

/** Every upright gets a grip, but shelves only around the selection, or tall units turn into a pincushion. */
function placeHandles(design: Design, parts: Part[], selection: CompartmentRef | null): Placed[] {
  return parts.flatMap((part): Placed[] => {
    if (part.role === "upright") {
      const column = Number(part.id.split("-")[1]) - 1;
      const isInner = column >= 0 && column < design.columns.length - 1;
      return isInner ? [{ board: { kind: "divider", column }, part, label: `Upright between columns ${column + 1} and ${column + 2}` }] : [];
    }
    const below = part.role === "shelf" ? part.compartment : null;
    if (!below || !selection || below.column !== selection.column) return [];
    const bounds = below.row === selection.row || below.row === selection.row - 1;
    return bounds ? [{ board: { kind: "shelf", below }, part, label: `Shelf ${below.row + 1} in column ${below.column + 1}` }] : [];
  });
}

type HandleProps = Omit<HandlesProps, "selection" | "layerRef"> & { board: Board; label: string };

function Handle({ design, board, label, locateRef, onPreview, onCommit, onCancel }: HandleProps) {
  /** Size when the drag began, minus the pointer's position then. Null while not dragging. */
  const grab = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const travel = boardTravel(design, board);

  const release = useRef(onCancel);
  useEffect(() => {
    release.current = onCancel;
  }, [onCancel]);
  // Unmounting mid-drag, for example by an undo, must not leave a change hanging.
  useEffect(
    () => () => {
      if (grab.current !== null) release.current();
    },
    [],
  );

  if (!travel) return null;
  const isUpright = board.kind === "divider";
  /** Pointer position along the way this board can move, in millimetres. */
  const along = (event: { clientX: number; clientY: number }): number | null => {
    const point = locateRef.current?.(event.clientX, event.clientY);
    if (!point) return null;
    return isUpright ? point.x : point.y;
  };
  const stop = (finish: () => void) => {
    if (grab.current === null) return;
    grab.current = null;
    setIsDragging(false);
    finish();
  };

  const step = (event: KeyboardEvent) => {
    const direction = isUpright ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowUp: 1, ArrowDown: -1 };
    const sign = Object.entries(direction).find(([key]) => key === event.key)?.[1];
    if (event.key === "Escape") return stop(onCancel);
    if (!sign) return;
    event.preventDefault();
    onPreview(moveBoard(design, board, travel.size + sign * (event.altKey ? 1 : SNAP)));
    onCommit();
  };

  const otherSide = isUpright ? design.columns[board.column + 1]?.width : design.columns[board.below.column]?.compartments[board.below.row + 1]?.height;
  return (
    <div className="handle" data-dragging={isDragging || undefined} data-axis={isUpright ? "x" : "y"}>
      <button
        type="button"
        role="slider"
        aria-label={label}
        aria-orientation={isUpright ? "horizontal" : "vertical"}
        aria-valuemin={travel.range.min.mm}
        aria-valuemax={travel.range.max.mm}
        aria-valuenow={travel.size}
        aria-valuetext={`${travel.size} mm ${isUpright ? "to its left" : "below it"}`}
        className="handle-grip"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const start = along(event);
          if (start === null) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          grab.current = travel.size - start;
          setIsDragging(true);
        }}
        onPointerMove={(event) => {
          if (grab.current === null) return;
          const now = along(event);
          if (now === null) return;
          const size = grab.current + now;
          onPreview(moveBoard(design, board, event.altKey ? size : Math.round(size / SNAP) * SNAP));
        }}
        onPointerUp={() => stop(onCommit)}
        onPointerCancel={() => stop(onCancel)}
        onKeyDown={step}
      />
      <output className="handle-near">{travel.size}</output>
      <output className="handle-far">{otherSide}</output>
    </div>
  );
}
