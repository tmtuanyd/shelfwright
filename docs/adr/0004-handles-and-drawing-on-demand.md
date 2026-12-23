# 4. HTML handles over a canvas that draws on demand

Status: accepted

## Problem

Dragging boards is the heart of the product. It has to work with a mouse, a finger and a keyboard, and the page should not drain a phone while nobody touches it.

## Options for the handles

1. Meshes in the scene. They move with the camera for free, but have no focus, no name for screen readers, and shrink on small screens.
2. The `<Html>` helper from drei. Tried first. It gives every handle its own React root, which caused unmount errors and lost a handle in the middle of a drag.
3. One layer of ordinary buttons over the canvas, moved by the scene on each frame it draws.

## Choice

Option 3. `Handles.tsx` renders sliders with labels, limits and arrow-key support. `OverlayProjection.tsx` projects their millimetre positions to the screen, and gives them the way back from a pointer to the front of the unit.

The canvas uses `frameloop="demand"`. A frame is drawn after an edit, a camera move or a theme change, and while an animation is still running. Geometries are declared as elements, so React Three Fiber frees the old one when a size changes. Materials and textures are made together and disposed together.

Some machines draw the scene with the processor, or with a very weak graphics card. `quality.tsx` times the frames, and once half of the last eight took over 50 ms it draws at half sharpness with still shadows while something is dragged. Everything is drawn in full again on release. Lowering quality for everyone was rejected: most visitors would lose sharpness and gain nothing.

## Costs

- On such a machine the shadows of a dragged board catch up only on release.
- Handles are always on top, even where a book would cover them.
- Every new animation must ask for its own frames. Forgetting shows as a frozen picture.

## Revisit when

There are many more handles than the dozen or so shown now, or when they must hide behind objects.
