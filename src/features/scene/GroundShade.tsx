import { useEffect, useMemo } from "react";
import { ShaderMaterial, Vector2 } from "three";

type GroundShadeProps = { width: number; height: number; depth: number; strength: number };

/** How far the halo spreads, in metres. */
const REACH = 1.1;

/**
 * The soft dark halo where the unit meets the floor and the wall. Like the corner shade, it is
 * worked out from the distance to a box of known size instead of being sampled.
 */
export function GroundShade({ width, height, depth, strength }: GroundShadeProps) {
  const material = useMemo(() => ({ floor: haloMaterial(1), wall: haloMaterial(-1) }), []);
  useEffect(
    () => () => {
      material.floor.dispose();
      material.wall.dispose();
    },
    [material],
  );
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} onBeforeRender={() => setHalo(material.floor, width, depth, strength)}>
        <planeGeometry args={[width + 2 * REACH, depth + 2 * REACH]} />
        <primitive object={material.floor} attach="material" />
      </mesh>
      <mesh position={[0, height / 2, -depth / 2 - 0.018]} onBeforeRender={() => setHalo(material.wall, width, height, strength * 0.32)}>
        <planeGeometry args={[width + 2 * REACH, height + 2 * REACH]} />
        <primitive object={material.wall} attach="material" />
      </mesh>
    </>
  );
}

function setHalo(material: ShaderMaterial, width: number, height: number, strength: number): void {
  material.uniforms.halfSize?.value.set(width / 2, height / 2);
  if (material.uniforms.strength) material.uniforms.strength.value = strength;
}

/** `cutSide` is the side of the box where the surface ends: the floor at the wall, the wall at the floor. */
function haloMaterial(cutSide: 1 | -1): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { halfSize: { value: new Vector2(1, 1) }, strength: { value: 1 }, cutSide: { value: cutSide } },
    vertexShader: /* glsl */ `
      varying vec2 vPoint;
      void main() {
        vPoint = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 halfSize;
      uniform float strength;
      uniform float cutSide;
      varying vec2 vPoint;
      void main() {
        if (vPoint.y * cutSide > halfSize.y + 0.02) discard;
        float gap = length(max(abs(vPoint) - halfSize, 0.0));
        float halo = 0.55 * exp(-gap / 0.05) + 0.45 * exp(-gap / 0.24);
        float fade = smoothstep(0.0, 0.3, ${REACH.toFixed(1)} - gap);
        gl_FragColor = vec4(0.08, 0.06, 0.1, halo * fade * strength);
      }
    `,
  });
}
