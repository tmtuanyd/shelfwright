import type { Fixture, Part, Vec3 } from "@/domain/parts";

/** How far doors are open and the unit is taken apart, each from 0 to 1. */
export type Progress = { open: number; apart: number };

export type Pose = { position: Vec3; turn: number };

const DOOR_ANGLE = 1.9;

/** Spreads the boards out from the middle of the floor, and lifts fronts and backs away. */
const SPREAD = { x: 0.24, y: 0.16 };
const LIFT = { front: 420, "drawer-box": 210, back: -160, other: 0 } as const;

/** A board or a fitting. Only boards have a stock. */
export type Movable = Pick<Part, "position" | "motion"> & { role: Part["role"] | Fixture["kind"]; stock?: Part["stock"] };

/** Where a board or fitting belongs at this moment, in millimetres. */
export function poseOf(item: Movable, progress: Progress, unitWidth: number): Pose {
  const moved = applyMotion(item, progress.open);
  const { position } = moved;
  return {
    turn: moved.turn,
    position: {
      x: position.x + progress.apart * SPREAD.x * (item.position.x - unitWidth / 2),
      y: position.y + progress.apart * SPREAD.y * item.position.y,
      z: position.z + progress.apart * LIFT[layerOf(item.role)],
    },
  };
}

function applyMotion({ position, motion }: Movable, open: number): Pose {
  switch (motion.kind) {
    case "fixed":
      return { position, turn: 0 };
    case "slide":
      return { position: { ...position, z: position.z + motion.distance * open }, turn: 0 };
    case "swing": {
      const turn = motion.direction * DOOR_ANGLE * open;
      const dx = position.x - motion.hinge.x;
      const dz = position.z - motion.hinge.z;
      const x = motion.hinge.x + dx * Math.cos(turn) + dz * Math.sin(turn);
      const z = motion.hinge.z - dx * Math.sin(turn) + dz * Math.cos(turn);
      return { position: { ...position, x, z }, turn };
    }
  }
}

function layerOf(role: Movable["role"]): keyof typeof LIFT {
  switch (role) {
    case "door":
    case "drawer-front":
    case "knob":
      return "front";
    case "drawer-side":
    case "drawer-end":
    case "drawer-bottom":
      return "drawer-box";
    case "back":
      return "back";
    default:
      return "other";
  }
}
