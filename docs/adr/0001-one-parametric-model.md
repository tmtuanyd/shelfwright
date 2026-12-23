# 1. One parametric model whose sizes always add up

Status: accepted

## Problem

The 3D view, the rules, the price and the cut list must describe the same piece of furniture. If each kept its own numbers, they would drift apart, and the customer would order something other than what the screen shows.

## Options

1. Keep the 3D scene as the truth and measure it. Simple to start, but it ties the price to Three.js and cannot run on the server.
2. Store a position for every board. Flexible, but boards can overlap or leave gaps, so every reader has to defend itself.
3. Store the outside size and the clear size of each column and compartment, and require that they add up exactly.

## Choice

Option 3. `Design` in `src/domain/design.ts` holds whole millimetres. Column widths plus uprights equal the outside width, and compartments plus shelves equal the outside height. `fit` restores this after an edit, sharing out leftover millimetres by largest fraction. `structureProblem` checks it on designs that come from outside. `buildUnit` then derives every board.

A unit test makes 4,000 random edits in a row and checks the sums after each one.

## Costs

- One change moves its neighbours. Widening the unit rescales every column, which is what people expect of a frame but not of a drawing tool.
- Shapes outside the grid, such as L-shaped units or compartments that span two columns, do not fit this model.

## Revisit when

A product needs compartments across columns. The model would then become a tree of splits.
