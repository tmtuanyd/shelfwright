import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { BackSide, ShaderMaterial } from "three";
import { sameRef, type CompartmentRef } from "@/domain/design";
import type { Opening } from "@/domain/parts";
import type { Progress } from "./pose";
import { MM } from "./units";

type OpeningsProps = {
  openings: Opening[];
  selection: CompartmentRef | null;
  progressRef: RefObject<Progress>;
  onSelect: (ref: CompartmentRef) => void;
};

/** The space inside each compartment: it shades the corners, reacts to the pointer and shows the selection. */
export function Openings({ openings, selection, progressRef, onSelect }: OpeningsProps) {
  const [hovered, setHovered] = useState<CompartmentRef | null>(null);
  const shade = useMemo(() => ({ backed: cornerShade(true), open: cornerShade(false) }), []);
  useEffect(
    () => () => {
      shade.backed.dispose();
      shade.open.dispose();
    },
    [shade],
  );
  // Boards that have been pulled apart no longer shade each other.
  useFrame(() => {
    const strength = 1 - progressRef.current.apart;
    for (const material of [shade.backed, shade.open]) {
      const uniform = material.uniforms.strength;
      if (uniform) uniform.value = strength;
    }
  });

  const select = (event: ThreeEvent<MouseEvent>, ref: CompartmentRef) => {
    event.stopPropagation();
    // A click that ends a drag of the camera is not a choice.
    if (event.delta <= 4) onSelect(ref);
  };

  return openings.map(({ ref, compartment, size, position }) => {
    const scale: [number, number, number] = [size.x * MM, size.y * MM, size.z * MM];
    const isSelected = sameRef(ref, selection);
    return (
      <group key={`${ref.column}-${ref.row}`} position={[position.x * MM, position.y * MM, position.z * MM]}>
        <mesh
          visible={false}
          scale={scale}
          onClick={(event) => select(event, ref)}
          onPointerOver={(event) => {
            event.stopPropagation();
            if (event.pointerType === "mouse") setHovered(ref);
          }}
          onPointerOut={() => setHovered((current) => (sameRef(current, ref) ? null : current))}
        >
          <boxGeometry />
        </mesh>
        <mesh scale={[scale[0] - 0.001, scale[1] - 0.001, scale[2] - 0.001]} material={compartment.back ? shade.backed : shade.open}>
          <boxGeometry />
        </mesh>
        {(isSelected || sameRef(ref, hovered)) && <Outline width={scale[0]} height={scale[1]} z={scale[2] / 2} isSelected={isSelected} />}
      </group>
    );
  });
}

function Outline({ width, height, z, isSelected }: { width: number; height: number; z: number; isSelected: boolean }) {
  const line = isSelected ? 0.007 : 0.004;
  const bars: { position: [number, number, number]; size: [number, number, number] }[] = [
    { position: [0, height / 2, z], size: [width + line, line, line] },
    { position: [0, -height / 2, z], size: [width + line, line, line] },
    { position: [-width / 2, 0, z], size: [line, height, line] },
    { position: [width / 2, 0, z], size: [line, height, line] },
  ];
  return bars.map(({ position, size }, index) => (
    <mesh key={index} position={position}>
      <boxGeometry args={size} />
      <meshBasicMaterial color={isSelected ? "#ffc62b" : "#ffffff"} toneMapped={false} />
    </mesh>
  ));
}

/**
 * Soft darkness in the corners of a compartment. The usual screen-space effect costs several
 * full-screen passes; here every opening is a box of known size, so the shade at a point follows
 * from its distance to the other walls and to the front.
 */
function cornerShade(hasBack: boolean): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: 1 }, hasBack: { value: hasBack ? 1 : 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vPoint;
      varying vec3 vSize;
      varying vec3 vFace;
      void main() {
        vSize = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        vPoint = position * vSize;
        vFace = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float strength;
      uniform float hasBack;
      varying vec3 vPoint;
      varying vec3 vSize;
      varying vec3 vFace;

      // Light left near a wall at this distance.
      float beside(float gap) {
        return 1.0 - 0.42 * exp(-gap / 0.055);
      }

      void main() {
        vec3 face = abs(vFace);
        if (face.z > 0.5 && hasBack < 0.5) discard;
        vec3 toLow = vPoint + vSize * 0.5;
        vec3 toHigh = vSize * 0.5 - vPoint;
        float light = 1.0;
        if (face.x < 0.5) light *= beside(toLow.x) * beside(toHigh.x);
        if (face.y < 0.5) light *= beside(toLow.y) * beside(toHigh.y);
        if (face.z < 0.5) light *= mix(1.0, beside(toLow.z), hasBack);
        float opening = min(vSize.x, vSize.y);
        light *= mix(0.58, 1.0, exp(-toHigh.z / opening));
        if (vFace.y > 0.5) light *= 0.88;
        gl_FragColor = vec4(0.05, 0.035, 0.03, (1.0 - light) * strength);
      }
    `,
  });
}
