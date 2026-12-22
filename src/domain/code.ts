import { BASES, FINISHES, type BaseId, type FinishId } from "./catalog";
import { isNonEmpty, structureProblem, type Column, type Compartment, type Design, type Front } from "./design";

/*
 * A design as short, readable, URL-safe text:
 *
 *   1.1800.1980.320.plinth.oak-natural.412-400O300d.412-719o
 *   | width height depth base finish   | one group per column: width-compartments
 *   version
 *
 * Compartments run from the bottom up: height, then o (open), d (door) or w (drawer). A
 * capital letter means it has a back. This text is the only form a design takes outside the
 * page: in links, in the cart, in the API and in the orders table.
 */

export const CODE_VERSION = "1";
/** Longest code a sound design can have is under this. Stripe metadata allows 500. */
export const MAX_CODE_LENGTH = 480;

export type Decoded = { ok: true; design: Design } | { ok: false; reason: string };

const FRONT_LETTERS: Record<Front, string> = { open: "o", door: "d", drawer: "w" };

export function encodeDesign(design: Design): string {
  const columns = design.columns.map((column) => `${column.width}-${column.compartments.map(encodeCompartment).join("")}`);
  return [CODE_VERSION, design.width, design.height, design.depth, design.base, design.finish, ...columns].join(".");
}

function encodeCompartment({ height, front, back }: Compartment): string {
  const letter = FRONT_LETTERS[front];
  return `${height}${back ? letter.toUpperCase() : letter}`;
}

/**
 * One decoder per published version. A saved link must open for as long as we sell shelves,
 * so a new format gets a new entry here and the old entries stay.
 */
const DECODERS: Record<string, (fields: string[]) => Decoded> = { "1": decodeV1 };

export function decodeDesign(code: string): Decoded {
  if (code.length > MAX_CODE_LENGTH) return broken("The link is longer than any design we can make.");
  const [version = "", ...fields] = code.split(".");
  const decode = Object.hasOwn(DECODERS, version) ? DECODERS[version] : undefined;
  if (!decode) return broken("The link was made by a version of the designer we do not recognise.");
  return decode(fields);
}

function decodeV1(fields: string[]): Decoded {
  const [width, height, depth, base = "", finish = "", ...columnTexts] = fields;
  if (!isBase(base)) return broken("The link names a base we do not make.");
  if (!isFinish(finish)) return broken("The link names a finish we do not make.");

  const columns = columnTexts.map(decodeColumn);
  const sound = columns.filter((column) => column !== null);
  if (sound.length !== columns.length || !isNonEmpty(sound)) return broken("Part of the link is missing or misspelt.");

  const design: Design = { width: millimetres(width), height: millimetres(height), depth: millimetres(depth), base, finish, columns: sound };
  const problem = structureProblem(design);
  return problem ? broken(problem) : { ok: true, design };
}

function decodeColumn(text: string): Column | null {
  const match = /^(\d{1,4})-((?:\d{1,4}[odwODW])+)$/.exec(text);
  if (!match) return null;
  const [, width, list = ""] = match;
  const compartments = [...list.matchAll(/(\d+)([a-zA-Z])/g)].map(([, height, letter = "o"]) => ({
    height: Number(height),
    front: frontFor(letter.toLowerCase()),
    back: letter !== letter.toLowerCase(),
  }));
  return isNonEmpty(compartments) ? { width: Number(width), compartments } : null;
}

function frontFor(letter: string): Front {
  switch (letter) {
    case "d":
      return "door";
    case "w":
      return "drawer";
    default:
      return "open";
  }
}

/** NaN for anything but plain digits. NaN then fails the size check. */
function millimetres(text: string | undefined): number {
  return text && /^\d{1,4}$/.test(text) ? Number(text) : Number.NaN;
}

function isBase(text: string): text is BaseId {
  return Object.hasOwn(BASES, text);
}

function isFinish(text: string): text is FinishId {
  return Object.hasOwn(FINISHES, text);
}

function broken(reason: string): Decoded {
  return { ok: false, reason };
}
