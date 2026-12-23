# 3. A design travels as short versioned text

Status: accepted

## Problem

A design has to move through links, the cart, the API, the orders table and Stripe's records. Links must keep working for years.

## Options

1. Save each design in the database and share an id. Short links, but sharing then needs a server, a clean-up policy and protection against abuse.
2. Put compressed JSON in the address. No design work, but unreadable, longer, and any change to the types breaks old links.
3. Define a small text format with a version number.

## Choice

Option 3, in `src/domain/code.ts`. For example `1.1000.800.300.legs.birch-clear.473-303O323w.473-303o323d` is a unit of 1000 by 800 by 300 mm with two columns. It is the only form a design takes outside the page. The first field picks a decoder from a table, so a new format adds an entry and keeps the old one. Decoding checks the characters, the names, the limits and the sums.

The largest possible design stays under 480 characters, below the 500 that Stripe allows in metadata.

## Costs

- A hand-written parser needs its own tests, including damaged input.
- Every published version must be readable for good. Finishes cannot be renamed, only retired.
- Anyone can write a code by hand. That is safe, because the server treats it as input like any other.

## Revisit when

Customers need names, notes or private designs. Those belong in a database, next to the code.
