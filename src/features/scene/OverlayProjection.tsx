import { useFrame, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Plane, Raycaster, Vector2, Vector3 } from "three";
import type { Design } from "@/domain/design";
import type { Overlay } from "./overlay";
import { MM } from "./units";

type OverlayProjectionProps = { design: Pick<Design, "width" | "depth"> } & Overlay;

export function OverlayProjection({ design, layerRef, locateRef }: OverlayProjectionProps) {
  const { width, depth } = design;
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);

  useEffect(() => {
    const raycaster = new Raycaster();
    const front = new Plane(new Vector3(0, 0, 1), (-depth / 2) * MM);
    locateRef.current = (clientX, clientY) => {
      const bounds = canvas.getBoundingClientRect();
      const pointer = new Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, 1 - ((clientY - bounds.top) / bounds.height) * 2);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.ray.intersectPlane(front, new Vector3());
      return hit ? { x: hit.x / MM + width / 2, y: hit.y / MM } : null;
    };
    return () => {
      locateRef.current = null;
    };
  }, [camera, canvas, width, depth, locateRef]);

  useFrame(({ size }) => {
    const point = new Vector3();
    for (const element of layerRef.current?.children ?? []) {
      if (!(element instanceof HTMLElement)) continue;
      point.set((Number(element.dataset.x) - width / 2) * MM, Number(element.dataset.y) * MM, (depth / 2) * MM).project(camera);
      moveElement(element, ((point.x + 1) / 2) * size.width, ((1 - point.y) / 2) * size.height);
    }
  });
  return null;
}

function moveElement(element: HTMLElement, x: number, y: number): void {
  element.style.transform = `translate(${x}px, ${y}px)`;
}
