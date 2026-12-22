import { CylinderGeometry, LatheGeometry, Vector2, type BufferGeometry } from "three";
import type { Fixture } from "@/domain/parts";
import { MM } from "./units";

const KNOB_PROFILE = [
  [0.0065, 0],
  [0.006, 0.009],
  [0.0095, 0.013],
  [0.0128, 0.017],
  [0.0125, 0.021],
  [0.009, 0.0236],
  [0, 0.024],
] as const;

/** A turned knob: a profile spun around the axis that points into the room. */
export class KnobGeometry extends LatheGeometry {
  constructor() {
    super(
      KNOB_PROFILE.map(([radius, height]) => new Vector2(radius, height)),
      28,
    );
    this.rotateX(Math.PI / 2);
  }
}

/** The same shapes the live scene draws, for the exported file. */
export function fittingGeometry(fixture: Fixture): BufferGeometry {
  switch (fixture.kind) {
    case "knob":
      return new KnobGeometry();
    case "leg":
      return new CylinderGeometry(0.012, 0.008, fixture.position.y * 2 * MM, 20);
  }
}
