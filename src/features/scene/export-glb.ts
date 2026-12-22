import { Group, Mesh, type Material } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import type { Design } from "@/domain/design";
import { buildUnit } from "@/domain/parts";
import { fittingGeometry } from "./fittings";
import { createMetal, loadBoardMaterials } from "./materials";
import { EDGE_RADIUS, PanelGeometry } from "./panel-geometry";
import { MM } from "./units";

/** Builds the unit afresh, closed and without books, and packs it as one binary glTF file. */
export async function exportGlb(design: Design): Promise<Blob> {
  const unit = buildUnit(design);
  const { materials, dispose } = await loadBoardMaterials(design.finish);
  const metal = createMetal();

  const root = new Group();
  root.name = "Shelfwright unit";
  const add = (mesh: Mesh, name: string, position: { x: number; y: number; z: number }) => {
    mesh.name = name;
    mesh.position.set((position.x - design.width / 2) * MM, position.y * MM, (position.z - design.depth / 2) * MM);
    root.add(mesh);
  };
  unit.parts.forEach((part, index) => {
    const { x, y, z } = part.size;
    const geometry = new PanelGeometry(x * MM, y * MM, z * MM, part.normal, part.grain, EDGE_RADIUS, index);
    add(new Mesh<PanelGeometry, Material[]>(geometry, materials[part.stock]), part.id, part.position);
  });
  for (const fixture of unit.fixtures) add(new Mesh(fittingGeometry(fixture), metal), fixture.id, fixture.position);

  try {
    const result = await new GLTFExporter().parseAsync(root, { binary: true });
    if (!(result instanceof ArrayBuffer)) throw new Error("The exporter did not return a binary file");
    return new Blob([result], { type: "model/gltf-binary" });
  } finally {
    root.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    metal.dispose();
    dispose();
  }
}
