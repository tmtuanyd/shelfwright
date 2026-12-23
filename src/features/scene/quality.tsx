import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";

/** Slower than this, a dragged board visibly lags behind the pointer. */
const SLOW_FRAME_MS = 50;
/** One slow frame can be a shader compiling. Half of the last few means the machine is slow. */
const SAMPLE = { frames: 8, slow: 4 };

const FULL_SHARPNESS: [min: number, max: number] = [1, 2];

/**
 * Keeps dragging usable on machines that draw slowly, such as those without a graphics card. Once
 * frames prove slow, the scene is drawn at half sharpness with still shadows while something is
 * dragged, and in full again on release. Fast machines never change.
 */
export function useQuality() {
  const [isSlow, setIsSlow] = useState(false);
  const isDragging = useIsDragging();
  const isReduced = isSlow && isDragging;
  const dpr = isReduced ? Math.min(window.devicePixelRatio, FULL_SHARPNESS[1]) / 2 : FULL_SHARPNESS;
  return { dpr, isReduced, onSlow: () => setIsSlow(true) };
}

/** True while a pointer moves with its button down, anywhere: the size rulers change the scene too. */
function useIsDragging(): boolean {
  const [isDragging, setIsDragging] = useState(false);
  useEffect(() => {
    const onMove = (event: PointerEvent) => setIsDragging(event.buttons > 0);
    const onEnd = () => setIsDragging(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, []);
  return isDragging;
}

/** Times drawn frames from inside the canvas, and holds the shadows still while quality is reduced. */
export function QualityControl({ isReduced, onSlow }: { isReduced: boolean; onSlow: () => void }) {
  const recentRef = useRef<number[]>([]);
  useFrame(({ gl }) => {
    gl.shadowMap.autoUpdate = !isReduced;
    const startedAt = performance.now();
    // A busy graphics driver holds back the next frame, which shows its cost without waiting for it.
    requestAnimationFrame(() => {
      recentRef.current = [...recentRef.current, performance.now() - startedAt].slice(-SAMPLE.frames);
      if (recentRef.current.filter((ms) => ms > SLOW_FRAME_MS).length >= SAMPLE.slow) onSlow();
    });
  });
  return null;
}
