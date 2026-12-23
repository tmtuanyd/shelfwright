# 2. Limits stop a drag, blockers stop the order

Status: accepted

## Problem

Wood sags, tall units tip and drawers need room. Allowing everything leads to orders nobody can build. Forbidding everything traps the customer, because the way from one good design to another often passes through a bad one.

## Options

1. Correct every edit silently. The unit then changes in ways nobody asked for.
2. Allow everything and complain at checkout, long after the mistake.
3. Split the rules in two: limits hold a board while it is dragged, and anything broken by other edits stays on screen as an issue that blocks the order.

## Choice

Option 3, in `src/domain/rules.ts`. Every limit carries its reason, so a stopped drag can say "a 19 mm painted MDF shelf sags under books beyond 710 mm". `checkDesign` returns blockers and advice. A repair is offered only after the rules have been run on its result: it must clear its own issue without adding another blocker.

The longest shelf comes from the formula for an evenly loaded beam, with 100 kg per square metre, a sag of 1/250 and half as much again for creep.

## Costs

- Checking repairs runs the rules again. In the worst case tried, with 83 issues, this took 88 ms. Working out candidates only until one passes brought it to 8 ms.
- The strength of a repair is limited to the edits we thought of. Some issues get an explanation and no button.

## Revisit when

Rules differ per workshop or country. They would then move to data with a version, like the price list.
