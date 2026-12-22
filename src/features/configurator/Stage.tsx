"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { shareDescription } from "@/domain/describe";
import { Handles } from "@/features/scene/Handles";
import type { Overlay } from "@/features/scene/overlay";
import { IconButton, QuietButton } from "@/ui/buttons";
import { Elevation } from "@/ui/Elevation";
import { FrontViewIcon, MinusIcon, PlusIcon, RedoIcon, UndoIcon } from "@/ui/icons";
import { useTheme } from "@/ui/theme";
import { useReducedMotion } from "@/ui/use-media";
import { useConfigurator, useDesign, useSelection, type View } from "./store";

// Three.js is most of the code of this app. It loads after the page is already usable.
const Scene = dynamic(() => import("@/features/scene/Scene"), { ssr: false });

const ZOOM = { min: 0.75, max: 2.2, step: 1.22 };

type SceneState = "loading" | "ready" | "lost" | "failed";

/** The shelving on its wall: the drawing first, the 3D scene over it once that has drawn. */
export function Stage() {
  const design = useDesign();
  const selection = useSelection();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const { view, select, preview, commit, cancel } = useConfigurator((state) => state);
  const [scene, setScene] = useState<SceneState>("loading");
  const [zoom, setZoom] = useState(1);
  const [resetKey, setResetKey] = useState(0);
  const hasWebGL = useSyncExternalStore(neverChanges, canUseWebGL, () => null);

  const layerRef: Overlay["layerRef"] = useRef(null);
  const locateRef: Overlay["locateRef"] = useRef(null);
  const onReady = useCallback(() => setScene("ready"), []);
  const onContextLost = useCallback(() => setScene("lost"), []);
  const shows3D = hasWebGL === true && (scene === "loading" || scene === "ready");
  const message = hasWebGL === false ? NO_WEBGL : scene === "lost" ? LOST : scene === "failed" ? FAILED : null;

  return (
    <div className="relative h-full" data-scene={shows3D ? scene : "drawing"}>
      <div
        className={`absolute inset-0 grid place-items-center p-[13%] transition-opacity duration-500 ${shows3D && scene === "ready" ? "opacity-0" : "opacity-100"}`}
        aria-hidden={shows3D && scene === "ready"}
      >
        <Elevation design={design} title={shareDescription(design)} className="max-h-full w-full max-w-4xl drop-shadow-[0_18px_18px_#231f2933]" />
      </div>
      {shows3D && (
        <SceneBoundary onError={() => setScene("failed")}>
          {/* Wider than its column and faded at the edges, so floor and shadows run on into the page. */}
          <div className={`stage-canvas absolute inset-0 transition-opacity duration-500 xl:-inset-x-24 ${scene === "ready" ? "opacity-100" : "opacity-0"}`}>
            <div role="group" aria-label="3D view of the shelving. Drag sideways to turn it, click a compartment to change it." className="absolute inset-0">
              <Scene
                design={design}
                selection={selection}
                view={view}
                theme={theme}
                zoom={zoom}
                resetKey={resetKey}
                layerRef={layerRef}
                locateRef={locateRef}
                reducedMotion={reducedMotion}
                onSelect={select}
                onReady={onReady}
                onContextLost={onContextLost}
              />
            </div>
            {scene === "ready" && !view.takenApart && (
              <Handles design={design} selection={selection} layerRef={layerRef} locateRef={locateRef} onPreview={preview} onCommit={commit} onCancel={cancel} />
            )}
          </div>
        </SceneBoundary>
      )}
      {message && (
        <div className="absolute inset-x-4 top-3 mx-auto flex max-w-xl flex-wrap items-center justify-center gap-3 text-center text-sm">
          <p>{message}</p>
          {scene !== "loading" && <QuietButton onClick={() => setScene("loading")}>Start 3D again</QuietButton>}
        </div>
      )}
      <div className="absolute inset-x-2 bottom-2 z-30 flex justify-between xl:top-2 xl:bottom-auto">
        <UndoRedo />
        {shows3D && (
          <div className="flex">
            <IconButton label="Zoom out" disabled={zoom <= ZOOM.min} onClick={() => setZoom((now) => Math.max(ZOOM.min, now / ZOOM.step))}>
              <MinusIcon />
            </IconButton>
            <IconButton label="Zoom in" disabled={zoom >= ZOOM.max} onClick={() => setZoom((now) => Math.min(ZOOM.max, now * ZOOM.step))}>
              <PlusIcon />
            </IconButton>
            <IconButton
              label="Reset the view"
              onClick={() => {
                setZoom(1);
                setResetKey((key) => key + 1);
              }}
            >
              <FrontViewIcon />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  );
}

const NO_WEBGL = "This browser cannot show 3D, so here is a drawing. Every control still works.";
const LOST = "The graphics card dropped the 3D view. Your design is safe.";
const FAILED = "The 3D view did not load. Your design is safe.";

const VIEW_BUTTONS: { part: keyof View; off: string; on: string }[] = [
  { part: "doorsOpen", off: "Open doors", on: "Close doors" },
  { part: "takenApart", off: "Take apart", on: "Put together" },
  { part: "objects", off: "Show objects", on: "Hide objects" },
];

function UndoRedo() {
  const { undo, redo } = useConfigurator((state) => state);
  const canUndo = useConfigurator((state) => state.history.past.length > 0);
  const canRedo = useConfigurator((state) => state.history.future.length > 0);
  return (
    <div className="flex">
      <IconButton label="Undo" disabled={!canUndo} onClick={undo}>
        <UndoIcon />
      </IconButton>
      <IconButton label="Redo" disabled={!canRedo} onClick={redo}>
        <RedoIcon />
      </IconButton>
    </div>
  );
}

export function ViewSwitches() {
  const { toggleView, view } = useConfigurator((state) => state);
  return (
    <div className="flex justify-center gap-1">
      {VIEW_BUTTONS.map(({ part, off, on }) => (
        <button key={part} type="button" className="pressable min-h-10 rounded-lg px-3 text-sm font-medium whitespace-nowrap hover:bg-ink/10" onClick={() => toggleView(part)}>
          {view[part] ? on : off}
        </button>
      ))}
    </div>
  );
}

const neverChanges = () => () => {};

let webGLSupport: boolean | null = null;

function canUseWebGL(): boolean {
  if (webGLSupport === null) {
    const context = document.createElement("canvas").getContext("webgl2");
    webGLSupport = context !== null;
    // Browsers allow only a few contexts at a time, so give this one back.
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webGLSupport;
}

/** Keeps the page alive when the 3D code fails to download or to start. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override componentDidCatch(error: unknown) {
    console.error("3D view failed", error);
    this.props.onError();
  }

  override render() {
    return this.state.hasFailed ? null : this.props.children;
  }
}
