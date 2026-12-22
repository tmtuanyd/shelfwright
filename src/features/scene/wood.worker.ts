import { paintWood, type WoodSpecies } from "./wood-texture";

// Painting a million pixels blocks for long enough to drop frames, so it happens here.
self.addEventListener("message", (event: MessageEvent<WoodSpecies>) => {
  const pixels = paintWood(event.data);
  self.postMessage(pixels, { transfer: [pixels.data.buffer] });
});
