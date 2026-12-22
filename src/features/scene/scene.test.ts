import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { buildUnit } from "@/domain/parts";
import { DEFAULT_STARTER } from "@/domain/starters";
import { EDGE_SLOT, FACE_SLOT, PanelGeometry, TEXTURE_SIZE } from "./panel-geometry";
import { poseOf } from "./pose";
import { paintWood } from "./wood-texture";

describe("board geometry", () => {
  const geometry = new PanelGeometry(0.8, 0.02, 0.3, "y", "x", 0.002, 0);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");

  it("measures exactly what was asked, rounding included", () => {
    geometry.computeBoundingBox();
    const size = geometry.boundingBox?.getSize(new Vector3()).toArray().map((value) => Number(value.toFixed(6)));
    expect(size).toEqual([0.8, 0.02, 0.3]);
  });

  it("faces outward everywhere, for lighting and for culling", () => {
    const index = geometry.getIndex();
    if (!index) throw new Error("The geometry has no index");
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let triangle = 0; triangle < index.count; triangle += 3) {
      a.fromBufferAttribute(position, index.getX(triangle));
      b.fromBufferAttribute(position, index.getX(triangle + 1));
      c.fromBufferAttribute(position, index.getX(triangle + 2));
      const winding = b.clone().sub(a).cross(c.clone().sub(a));
      const shading = new Vector3().fromBufferAttribute(normal, index.getX(triangle));
      expect(winding.dot(shading)).toBeGreaterThan(0);
    }
  });

  it("maps the grain along the board at real scale", () => {
    const face = geometry.groups.find((group) => group.materialIndex === FACE_SLOT);
    const edge = geometry.groups.find((group) => group.materialIndex === EDGE_SLOT);
    expect((face?.count ?? 0) + (edge?.count ?? 0)).toBe(geometry.getIndex()?.count);
    const vertices = Array.from({ length: face?.count ?? 0 }, (_, i) => geometry.getIndex()?.getX(i) ?? 0);
    const us = vertices.map((vertex) => uv.getX(vertex));
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(0.8 / TEXTURE_SIZE.along, 2);
  });
});

describe("poses", () => {
  const { design } = DEFAULT_STARTER;
  const { parts } = buildUnit(design);

  it("leaves everything in place when closed and assembled", () => {
    for (const part of parts) {
      const pose = poseOf(part, { open: 0, apart: 0 }, design.width);
      expect(pose.position).toEqual(part.position);
      expect(pose.turn).toBeCloseTo(0);
    }
  });

  it("swings doors into the room, never into the unit", () => {
    for (const door of parts.filter((part) => part.role === "door")) {
      for (const open of [0.1, 0.5, 1]) expect(poseOf(door, { open, apart: 0 }, design.width).position.z).toBeGreaterThan(door.position.z);
    }
  });
});

describe("wood texture", () => {
  it("tiles without a visible seam along the grain", () => {
    const { data, width, height } = paintWood("oak");
    const step = (x1: number, x2: number) => {
      let total = 0;
      for (let y = 0; y < height; y += 1) total += Math.abs((data[(y * width + x1) * 4] ?? 0) - (data[(y * width + x2) * 4] ?? 0));
      return total / height;
    };
    expect(step(width - 1, 0)).toBeLessThan(3 * step(500, 501) + 1);
  });
});
