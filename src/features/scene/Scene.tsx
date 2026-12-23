"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { NeutralToneMapping, PCFShadowMap } from "three";
import type { CompartmentRef, Design } from "@/domain/design";
import { buildUnit } from "@/domain/parts";
import type { Theme } from "@/ui/theme";
import { CameraRig } from "./CameraRig";
import { useBoardMaterials } from "./materials";
import { Objects, roomOnTop } from "./Objects";
import { Openings } from "./Openings";
import type { Overlay } from "./overlay";
import { OverlayProjection } from "./OverlayProjection";
import type { Progress } from "./pose";
import { QualityControl, useQuality } from "./quality";
import { Studio } from "./Studio";
import { UnitModel } from "./UnitModel";
import { MM } from "./units";

export type SceneProps = {
  design: Design;
  selection: CompartmentRef | null;
  view: { doorsOpen: boolean; takenApart: boolean; objects: boolean };
  theme: Theme;
  zoom: number;
  resetKey: number;
  reducedMotion: boolean;
  onSelect: (ref: CompartmentRef | null) => void;
  onReady: () => void;
  onContextLost: () => void;
} & Overlay;

export default function Scene(props: SceneProps) {
  const { dpr, isReduced, onSlow } = useQuality();
  return (
    <Canvas
      // Draw only when something changed. A still page costs no battery.
      frameloop="demand"
      dpr={dpr}
      shadows={{ type: PCFShadowMap }}
      camera={{ fov: 26, near: 0.1, far: 40, position: [-1.5, 1.2, 5] }}
      gl={{ antialias: true, alpha: true, toneMapping: NeutralToneMapping }}
      onPointerMissed={(event) => {
        if (event.type === "click") props.onSelect(null);
      }}
    >
      <SceneContent {...props} />
      <QualityControl isReduced={isReduced} onSlow={onSlow} />
    </Canvas>
  );
}

function SceneContent({ design, selection, view, theme, zoom, resetKey, layerRef, locateRef, reducedMotion, ...on }: SceneProps) {
  const unit = useMemo(() => buildUnit(design), [design]);
  const materials = useBoardMaterials(design.finish);
  const progressRef = useRef<Progress>({ open: 0, apart: 0 });
  const { doorsOpen, takenApart, objects } = view;
  const target = useMemo(() => ({ open: doorsOpen ? 1 : 0, apart: takenApart ? 1 : 0 }), [doorsOpen, takenApart]);
  useContextLoss(on.onContextLost);
  useFirstFrame(on.onReady);

  const [width, height, depth] = [design.width * MM, design.height * MM, design.depth * MM];
  const spread = takenApart ? 1.24 : 1;
  // Kept free even when the objects are hidden, so hiding them does not move the camera.
  const framedHeight = height * spread + roomOnTop(design) * MM;
  return (
    <>
      <Studio theme={theme} width={width} height={height} depth={depth} />
      <CameraRig width={width * spread} height={framedHeight} depth={depth * (takenApart ? 2.2 : 1)} zoom={zoom} resetKey={resetKey} />
      <UnitModel unit={unit} width={design.width} depth={design.depth} materials={materials} target={target} progressRef={progressRef} reducedMotion={reducedMotion} />
      <group position={[-width / 2, 0, -depth / 2]}>
        <Openings openings={unit.openings} selection={takenApart ? null : selection} progressRef={progressRef} onSelect={on.onSelect} />
        {objects && !takenApart && <Objects design={design} openings={unit.openings} />}
      </group>
      <OverlayProjection design={design} layerRef={layerRef} locateRef={locateRef} />
    </>
  );
}

function useContextLoss(onContextLost: () => void) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onContextLost);
    return () => canvas.removeEventListener("webglcontextlost", onContextLost);
  }, [canvas, onContextLost]);
}

/** Reports once the unit has been drawn, so the drawing underneath can fade out. */
function useFirstFrame(onReady: () => void) {
  const report = useRef(onReady);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => report.current());
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);
}
