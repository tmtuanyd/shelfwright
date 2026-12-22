import { FINISHES } from "@/domain/catalog";
import type { Design } from "@/domain/design";
import { buildUnit, type Part } from "@/domain/parts";

const FRONT_ROLES: Part["role"][] = ["back", "plinth", "upright", "top", "bottom", "shelf", "door", "drawer-front"];

/**
 * A front view drawn from the same parts as the 3D model. It needs no browser features, so it
 * serves as the picture before 3D has loaded, without WebGL, in the cart and in link previews.
 */
type ElevationProps = {
  design: Design;
  title?: string;
  className?: string;
  /** Fixed size in pixels, for link previews, which have no stylesheet. */
  size?: { width: number; height: number };
};

export function Elevation({ design, title, className, size }: ElevationProps) {
  const { parts, fixtures } = buildUnit(design);
  const colour = FINISHES[design.finish].colour;
  const shown = parts.filter((part) => FRONT_ROLES.includes(part.role)).sort((a, b) => FRONT_ROLES.indexOf(a.role) - FRONT_ROLES.indexOf(b.role));
  const line = Math.max(design.width, design.height) / 260;
  return (
    <svg viewBox={`${-line} ${-line} ${design.width + 2 * line} ${design.height + 2 * line}`} {...size} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect x={2} y={2} width={design.width - 4} height={design.height - 4 - (design.base === "legs" ? 120 : 0)} fill="#1c1410" opacity={0.2} />
      {shown.map((part) => (
        <rect
          key={part.id}
          x={part.position.x - part.size.x / 2}
          y={design.height - part.position.y - part.size.y / 2}
          width={part.size.x}
          height={part.size.y}
          fill={part.role === "back" ? darken(colour) : colour}
          stroke="currentColor"
          strokeOpacity={0.4}
          strokeWidth={line * 0.5}
        />
      ))}
      {fixtures.map((fixture) =>
        fixture.kind === "knob" ? (
          <circle key={fixture.id} cx={fixture.position.x} cy={design.height - fixture.position.y} r={13} fill="#2a2829" />
        ) : (
          <rect key={fixture.id} x={fixture.position.x - 11} y={design.height - 2 * fixture.position.y} width={22} height={2 * fixture.position.y} fill="#2a2829" />
        ),
      )}
    </svg>
  );
}

/** Two thirds of the colour, for surfaces that lie in shadow. */
function darken(hex: string): string {
  const channels = [1, 3, 5].map((start) => Math.round(Number.parseInt(hex.slice(start, start + 2), 16) * 0.68));
  return `rgb(${channels.join(", ")})`;
}
