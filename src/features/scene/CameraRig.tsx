import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef, type ComponentRef } from "react";
import { PerspectiveCamera, Spherical, Vector3 } from "three";

type CameraRigProps = {
  /** Outside size in metres of what must stay in view. */
  width: number;
  height: number;
  depth: number;
  zoom: number;
  /** Changing this number returns the camera to its first position. */
  resetKey: number;
};

const START_TURN = -0.42;
const START_TILT = 1.42;
const MARGIN = { height: 1.26, width: 1.34 };

/**
 * Keeps the whole unit framed when its size, the window or the zoom changes, without touching
 * the angle the customer chose.
 */
export function CameraRig({ width, height, depth, zoom, resetKey }: CameraRigProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const lastReset = useRef<number | null>(null);

  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !controls.current) return;
    const target = new Vector3(0, height * 0.48, 0);
    const halfFov = Math.tan((camera.fov * Math.PI) / 360);
    // Seen at an angle, depth adds to the apparent width.
    const byHeight = (height * MARGIN.height) / 2 / halfFov;
    const byWidth = ((width + depth * 0.7) * MARGIN.width) / 2 / halfFov / aspect;
    const distance = Math.max(byHeight, byWidth, 0.9) / zoom + depth / 2;

    const angle = new Spherical().setFromVector3(camera.position.clone().sub(controls.current.target));
    if (lastReset.current !== resetKey) {
      lastReset.current = resetKey;
      angle.set(distance, START_TILT, START_TURN);
    }
    angle.radius = distance;
    camera.position.setFromSpherical(angle).add(target);
    controls.current.target.copy(target);
    controls.current.update();
    invalidate();
  }, [camera, width, height, depth, zoom, aspect, resetKey, invalidate]);

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableZoom={false}
      enableDamping={false}
      minPolarAngle={0.75}
      maxPolarAngle={1.56}
      minAzimuthAngle={-1.15}
      maxAzimuthAngle={1.15}
      rotateSpeed={0.7}
    />
  );
}
