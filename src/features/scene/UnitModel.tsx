import { extend, useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef, type RefObject } from "react";
import type { Group, MeshStandardMaterial } from "three";
import type { Fixture, Part, Unit } from "@/domain/parts";
import { KnobGeometry } from "./fittings";
import { createMetal, type BoardMaterials } from "./materials";
import { EDGE_RADIUS, PanelGeometry } from "./panel-geometry";
import { poseOf, type Movable, type Progress } from "./pose";
import { MM } from "./units";

/*
 * As elements, geometries belong to React Three Fiber: it rebuilds one when an argument
 * changes and frees the GPU memory of the one it replaces.
 */
const Panel = extend(PanelGeometry);
const Knob = extend(KnobGeometry);

/** Share of the remaining distance covered per second: quick to start, soft to land. */
const EASE_RATE = 9;

type UnitModelProps = {
  unit: Unit;
  width: number;
  depth: number;
  materials: BoardMaterials;
  target: Progress;
  /** Current state of the animation, shared with the compartment shading. */
  progressRef: RefObject<Progress>;
  reducedMotion: boolean;
};

export function UnitModel({ unit, width, depth, materials, target, progressRef, reducedMotion }: UnitModelProps) {
  const groupRef = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const metal = useMemo(() => createMetal(), []);
  useEffect(() => () => metal.dispose(), [metal]);

  const items = useMemo(() => {
    const fittings = unit.fixtures.map((fixture) => ({ ...fixture, role: fixture.kind }));
    return new Map<string, Movable>([...unit.parts, ...fittings].map((item) => [item.id, item]));
  }, [unit]);

  // Place everything after an edit, and start the animation when a target changes.
  useEffect(() => {
    placeAll(groupRef.current, items, progressRef.current, width);
    invalidate();
  }, [items, progressRef, width, target, invalidate]);

  // The canvas draws on demand, so ask for another frame only while something still moves.
  useFrame((_, delta) => {
    const now = progressRef.current;
    if (now.open === target.open && now.apart === target.apart) return;
    const step = reducedMotion ? 1 : 1 - Math.exp(-EASE_RATE * Math.min(delta, 0.05));
    const next = { open: approach(now.open, target.open, step), apart: approach(now.apart, target.apart, step) };
    progressRef.current = next;
    placeAll(groupRef.current, items, next, width);
    invalidate();
  });

  return (
    <group ref={groupRef} position={[-width * MM * 0.5, 0, -depth * MM * 0.5]}>
      {unit.parts.map((part, index) => (
        <Board key={part.id} part={part} seed={index} material={materials[part.stock]} />
      ))}
      {unit.fixtures.map((fixture) => (
        <Fitting key={fixture.id} fixture={fixture} material={metal} />
      ))}
    </group>
  );
}

function placeAll(group: Group | null, items: Map<string, Movable>, progress: Progress, unitWidth: number): void {
  const isClosed = progress.open === 0 && progress.apart === 0;
  for (const object of group?.children ?? []) {
    const item = items.get(object.name);
    if (!item) continue;
    const { position, turn } = poseOf(item, progress, unitWidth);
    object.position.set(position.x * MM, position.y * MM, position.z * MM);
    object.rotation.y = turn;
    // Drawer boxes are most of the boards in a big unit, and nobody sees them in a closed one.
    object.visible = !(isClosed && item.stock === "drawer-box");
  }
}

function approach(from: number, to: number, step: number): number {
  const next = from + (to - from) * step;
  return Math.abs(to - next) < 0.001 ? to : next;
}

type BoardProps = { part: Part; seed: number; material: BoardMaterials[Part["stock"]] };

/** Parts are new objects after every edit, so compare what is drawn rather than identity. */
const Board = memo(function Board({ part, seed, material }: BoardProps) {
  const { size, normal, grain } = part;
  return (
    <mesh name={part.id} material={material} castShadow receiveShadow>
      <Panel args={[size.x * MM, size.y * MM, size.z * MM, normal, grain, EDGE_RADIUS, seed]} />
    </mesh>
  );
}, isSameBoard);

function isSameBoard(before: BoardProps, after: BoardProps): boolean {
  const [a, b] = [before.part.size, after.part.size];
  return before.material === after.material && before.seed === after.seed && a.x === b.x && a.y === b.y && a.z === b.z;
}

function Fitting({ fixture, material }: { fixture: Fixture; material: MeshStandardMaterial }) {
  switch (fixture.kind) {
    case "knob":
      return (
        <mesh name={fixture.id} material={material} castShadow>
          <Knob />
        </mesh>
      );
    case "leg":
      return (
        <mesh name={fixture.id} material={material} castShadow>
          <cylinderGeometry args={[0.012, 0.008, fixture.position.y * 2 * MM, 20]} />
        </mesh>
      );
  }
}
