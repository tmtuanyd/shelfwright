import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, LatheGeometry, MeshStandardMaterial, Object3D, SplineCurve, Vector2, type InstancedMesh } from "three";
import type { Design } from "@/domain/design";
import type { Opening } from "@/domain/parts";
import { MM } from "./units";

type Book = { x: number; y: number; z: number; width: number; height: number; depth: number; lean: number; colour: string };
type Pot = { x: number; y: number; z: number; scale: number; colour: string };

const COVERS = ["#e8e2d6", "#2f3a4a", "#b9563c", "#d9a441", "#7f8f7a", "#c9bfae", "#4a3f45", "#8fa3ad", "#efe9df", "#6d2f2a"];
const GLAZES = ["#efeae1", "#59656b", "#c8a98a"];

const POT_HEIGHT = 246;
const TOP_POT_SCALE = 1.05;

/** Room in millimetres above the unit: a pot stands on units low enough to look down on. */
export function roomOnTop(design: Design): number {
  return design.height < 1000 ? POT_HEIGHT * TOP_POT_SCALE : 0;
}

/** Books and pots for scale. They are not part of the unit, its price or the exported model. */
export function Objects({ design, openings }: { design: Design; openings: Opening[] }) {
  const { books, pots } = useMemo(() => furnish(design, openings), [design, openings]);
  const shared = useMemo(
    () => ({ box: new BoxGeometry(), pot: potGeometry(), paper: new MeshStandardMaterial({ roughness: 0.85 }) }),
    [],
  );
  useEffect(
    () => () => {
      shared.box.dispose();
      shared.pot.dispose();
      shared.paper.dispose();
    },
    [shared],
  );

  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const placer = new Object3D();
    const colour = new Color();
    for (const [index, book] of books.entries()) {
      placer.position.set(book.x * MM, book.y * MM, book.z * MM);
      placer.rotation.z = book.lean;
      placer.scale.set(book.width * MM, book.height * MM, book.depth * MM);
      placer.updateMatrix();
      mesh.current.setMatrixAt(index, placer.matrix);
      mesh.current.setColorAt(index, colour.set(book.colour));
    }
    mesh.current.count = books.length;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [books]);

  // Room for more books than needed now, so dragging a shelf does not rebuild the buffer.
  const capacity = Math.ceil((books.length + 1) / 100) * 100;
  return (
    <>
      <instancedMesh key={capacity} ref={mesh} args={[shared.box, shared.paper, capacity]} castShadow receiveShadow />
      {pots.map((pot, index) => (
        <mesh key={index} geometry={shared.pot} position={[pot.x * MM, pot.y * MM, pot.z * MM]} scale={pot.scale} castShadow receiveShadow>
          <meshStandardMaterial color={pot.colour} roughness={0.5} />
        </mesh>
      ))}
    </>
  );
}

/** Fills some open compartments. The same place always gets the same objects, so nothing jumps while editing. */
function furnish(design: Design, openings: Opening[]): { books: Book[]; pots: Pot[] } {
  const books: Book[] = [];
  const pots: Pot[] = [];
  for (const { ref, compartment, size, position } of openings) {
    if (compartment.front !== "open" || size.y < 190) continue;
    const random = randomFrom(ref.column * 31 + ref.row * 7 + 5);
    const mood = random();
    const floor = position.y - size.y / 2;
    const left = position.x - size.x / 2;
    if (mood < 0.62) books.push(...rowOfBooks({ random, left, floor, width: size.x, height: size.y, depth: design.depth }));
    else if (mood < 0.86) {
      const scale = Math.min(1, (size.y - 40) / 260) * (0.75 + random() * 0.25);
      pots.push({ x: left + size.x * (0.3 + random() * 0.4), y: floor, z: design.depth * 0.5, scale, colour: GLAZES[Math.floor(random() * GLAZES.length)] ?? "#efeae1" });
    }
  }
  if (roomOnTop(design) > 0) {
    pots.push({ x: design.width * 0.8, y: design.height, z: design.depth * 0.5, scale: TOP_POT_SCALE, colour: "#59656b" });
  }
  return { books, pots };
}

type Shelf = { random: () => number; left: number; floor: number; width: number; height: number; depth: number };

function rowOfBooks({ random, left, floor, width, height, depth }: Shelf): Book[] {
  const books: Book[] = [];
  const end = width * (0.45 + random() * 0.45) - 60;
  const tallest = Math.min(height - 35, 300);
  for (let x = 6; x < end; ) {
    const thickness = 14 + random() * 30;
    const bookHeight = tallest * (0.68 + random() * 0.32);
    const bookDepth = Math.min(depth - 40, bookHeight * 0.74);
    const isLast = x + thickness >= end;
    const lean = isLast && books.length > 3 ? 0.16 : 0;
    books.push({
      x: left + x + thickness / 2 + (lean * bookHeight) / 2 + (lean ? 4 : 0),
      y: floor + bookHeight / 2 + (lean * thickness) / 2,
      z: depth - 30 - bookDepth / 2 - random() * 12,
      width: thickness - 1,
      height: bookHeight,
      depth: bookDepth,
      lean,
      colour: COVERS[Math.floor(random() * COVERS.length)] ?? "#e8e2d6",
    });
    x += thickness;
  }
  return books;
}

function potGeometry(): LatheGeometry {
  const profile = [
    [0.05, 0],
    [0.078, 0.03],
    [0.09, 0.08],
    [0.082, 0.13],
    [0.052, 0.175],
    [0.036, 0.2],
    [0.037, 0.232],
    [0.045, POT_HEIGHT * MM],
  ].map(([x = 0, y = 0]) => new Vector2(x, y));
  const smooth = new SplineCurve(profile).getPoints(36);
  return new LatheGeometry([new Vector2(0, 0), ...smooth, new Vector2(0.034, 0.236), new Vector2(0.03, 0.2)], 56);
}

function randomFrom(seed: number): () => number {
  let state = (seed * 7919) % 2_147_483_647;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

