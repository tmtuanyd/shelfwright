import { useEffect, useMemo, useState } from "react";
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import { DRAWER_BOX_THICKNESS, FINISHES, MATERIALS, type FinishId, type MaterialId } from "@/domain/catalog";
import type { Stock } from "@/domain/parts";
import { TEXTURE_SIZE } from "./panel-geometry";
import { paintPlywoodEdge, type Pixels, type WoodSpecies } from "./wood-texture";

/** One material for the faces and one for the edges, in the order of the geometry's slots. */
export type BoardMaterials = Record<Stock, [face: MeshStandardMaterial, edge: MeshStandardMaterial]>;

/** Painted pixels are kept for the visit: switching back to a wood should be instant. */
const paintedWood = new Map<WoodSpecies, Promise<Pixels>>();

function loadWood(species: WoodSpecies): Promise<Pixels> {
  const known = paintedWood.get(species);
  if (known) return known;
  const painting = new Promise<Pixels>((resolve, reject) => {
    const worker = new Worker(new URL("./wood.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", (event: MessageEvent<Pixels>) => {
      resolve(event.data);
      worker.terminate();
    });
    worker.addEventListener("error", (event) => {
      reject(new Error(event.message));
      worker.terminate();
    });
    worker.postMessage(species);
  });
  painting.catch(() => paintedWood.delete(species));
  paintedWood.set(species, painting);
  return painting;
}

/** The painted wood, or null until it is ready. A flat colour stands in meanwhile. */
function useWood(species: WoodSpecies | null): Pixels | null {
  const [loaded, setLoaded] = useState<{ species: WoodSpecies; pixels: Pixels } | null>(null);
  useEffect(() => {
    if (!species) return;
    let isCurrent = true;
    loadWood(species).then(
      (pixels) => {
        if (isCurrent) setLoaded({ species, pixels });
      },
      (error: unknown) => console.warn("Wood texture unavailable, showing a flat colour", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [species]);
  return loaded?.species === species ? loaded.pixels : null;
}

export function useBoardMaterials(finishId: FinishId): BoardMaterials {
  const { material } = FINISHES[finishId];
  const wood = useWood(material === "mdf" ? null : material);
  const birch = useWood("birch");

  const set = useMemo(() => createMaterials(finishId, wood, birch), [finishId, wood, birch]);
  useEffect(() => set.dispose, [set]);
  return set.materials;
}

/** The same materials for one-off use outside React. The caller disposes them. */
export async function loadBoardMaterials(finishId: FinishId): Promise<MaterialSet> {
  const { material } = FINISHES[finishId];
  const [wood, birch] = await Promise.all([material === "mdf" ? null : loadWood(material), loadWood("birch")]);
  return createMaterials(finishId, wood, birch);
}

/** Black steel for knobs and legs. */
export function createMetal(): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: "#2a2829", metalness: 0.75, roughness: 0.42 });
}

type MaterialSet = { materials: BoardMaterials; dispose: () => void };

function createMaterials(finishId: FinishId, wood: Pixels | null, birch: Pixels | null): MaterialSet {
  const finish = FINISHES[finishId];
  const textures: Texture[] = [];
  const texture = (pixels: Pixels, repeatAcross: number): Texture => {
    const created = toTexture(pixels, repeatAcross);
    textures.push(created);
    return created;
  };

  const pair = (species: MaterialId, pixels: Pixels | null, look: { stain: string; flat: string; roughness: number }, thickness: number): BoardMaterials[Stock] => {
    if (!pixels) {
      const flat = () => new MeshStandardMaterial({ color: look.flat, roughness: look.roughness });
      return [flat(), flat()];
    }
    const edgeMap = species === "birch" ? texture(paintPlywoodEdge(), 1) : texture(pixels, thickness / 1000 / TEXTURE_SIZE.across);
    return [
      new MeshStandardMaterial({ map: texture(pixels, 1), color: look.stain, roughness: look.roughness }),
      new MeshStandardMaterial({ map: edgeMap, color: look.stain, roughness: look.roughness + 0.1 }),
    ];
  };

  const main = pair(finish.material, wood, { stain: finish.stain, flat: finish.colour, roughness: finish.roughness }, MATERIALS[finish.material].thickness);
  const clear = FINISHES["birch-clear"];
  const drawerBox = pair("birch", birch, { stain: clear.stain, flat: clear.colour, roughness: 0.7 }, DRAWER_BOX_THICKNESS);
  const materials: BoardMaterials = { main, back: main, "drawer-box": drawerBox };

  const dispose = () => {
    for (const material of [...main, ...drawerBox]) material.dispose();
    for (const item of textures) item.dispose();
  };
  return { materials, dispose };
}

function toTexture({ data, width, height }: Pixels, repeatAcross: number): DataTexture {
  const texture = new DataTexture(data, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1, repeatAcross);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
