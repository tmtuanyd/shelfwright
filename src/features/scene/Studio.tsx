import { Environment, Lightformer } from "@react-three/drei";
import { memo, useEffect, useRef } from "react";
import { BackSide, type DirectionalLight } from "three";
import { GroundShade } from "./GroundShade";
import type { Theme } from "@/ui/theme";

const LOOK = {
  day: { environment: 0.7, key: 2.5, keyColour: "#fff6ea", floorShadow: 0.24, wallShadow: 0.15, halo: 0.42 },
  evening: { environment: 0.34, key: 2.1, keyColour: "#ffe7cb", floorShadow: 0.45, wallShadow: 0.42, halo: 0.75 },
} as const;

type StudioProps = { theme: Theme; /** Outside size of the unit, in metres. */ width: number; height: number; depth: number };

/**
 * A photo studio built from lights only: one key light for shadows, and soft boxes baked into an
 * environment map for reflections, once per theme. Floor and wall draw nothing but shadow, so the
 * unit stands on the page itself. No image files are downloaded.
 */
export function Studio({ theme, width, height, depth }: StudioProps) {
  const look = LOOK[theme];
  const reach = Math.max(width, height) * 0.9 + 0.6;
  const wall = -depth / 2 - 0.02;
  return (
    <>
      {/* The key is needed: `Environment` does not notice a new intensity by itself. */}
      <Reflections key={theme} intensity={look.environment} />
      <KeyLight colour={look.keyColour} intensity={look.key} height={height} reach={reach} />
      <GroundShade width={width} height={height} depth={depth} strength={look.halo} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.0005, wall + 4]} receiveShadow>
        <planeGeometry args={[16, 8]} />
        <shadowMaterial opacity={look.floorShadow} />
      </mesh>
      <mesh position={[0, 4, wall]} receiveShadow>
        <planeGeometry args={[16, 8]} />
        <shadowMaterial opacity={look.wallShadow} />
      </mesh>
    </>
  );
}

/**
 * What the wood and steel reflect. `Environment` renders all of it again whenever its children are
 * new objects, so they are created once here and not on every step of a drag.
 */
const softBoxes = (
  <>
    <Lightformer form="rect" intensity={2.4} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[9, 7, 1]} />
    <Lightformer form="rect" intensity={1.7} position={[-6, 2, 4]} rotation-y={Math.PI / 2.6} scale={[5, 5, 1]} />
    <Lightformer form="rect" intensity={1} position={[6, 2, 4]} rotation-y={-Math.PI / 2.6} scale={[3, 5, 1]} color="#eef1ff" />
    <Lightformer form="rect" intensity={0.7} position={[0, 1.5, 8]} rotation-y={Math.PI} scale={[12, 5, 1]} />
    <mesh scale={20}>
      <sphereGeometry args={[1, 16, 16]} />
      <meshBasicMaterial color="#5c5a60" side={BackSide} />
    </mesh>
  </>
);

const Reflections = memo(function Reflections({ intensity }: { intensity: number }) {
  return (
    <Environment frames={1} resolution={128} environmentIntensity={intensity}>
      {softBoxes}
    </Environment>
  );
});

function KeyLight({ colour, intensity, height, reach }: { colour: string; intensity: number; height: number; reach: number }) {
  const light = useRef<DirectionalLight>(null);
  // Three.js reads the shadow frustum once, so tell it when the unit changes size.
  useEffect(() => {
    light.current?.shadow.camera.updateProjectionMatrix();
  }, [reach]);
  return (
    <directionalLight
      ref={light}
      color={colour}
      intensity={intensity}
      position={[-3.4, height + 2.2, 3.6]}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-radius={5}
      shadow-bias={-0.0002}
      shadow-normalBias={0.012}
      shadow-camera-left={-reach}
      shadow-camera-right={reach}
      shadow-camera-top={reach}
      shadow-camera-bottom={-reach}
      shadow-camera-near={0.5}
      shadow-camera-far={12}
    />
  );
}
