import { FINISHES } from "@/domain/catalog";
import type { Design } from "@/domain/design";
import { buildUnit, type Part } from "@/domain/parts";

const FRONT_ROLES: Part["role"][] = ["back", "plinth", "upright", "top", "bottom", "shelf", "door", "drawer-front"];

/**
 * A front view drawn from the same parts as the 3D model. It needs no browser features, so it
 * serves as the picture before 3D has loaded, without WebGL, in the cart and in link previews.
 */
export function Elevation({ design, title, className }: { design: Design; title?: string; className?: string }) {
  const { parts, fixtures } = buildUnit(design);
  const colour = FINISHES[design.finish].colour;
  const shown = parts.filter((part) => FRONT_ROLES.includes(part.role)).sort((a, b) => FRONT_ROLES.indexOf(a.role) - FRONT_ROLES.indexOf(b.role));
  const line = Math.max(design.width, design.height) / 260;
  return (
    <svg viewBox={`${-line} ${-line} ${design.width + 2 * line} ${design.height + 2 * line}`} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect x={2} y={2} width={design.width - 4} height={design.height - 4 - (design.base === "legs" ? 120 : 0)} fill="#1c1410" opacity={0.42} />
      {shown.map((part) => (
        <rect
          key={part.id}
          x={part.position.x - part.size.x / 2}
          y={design.height - part.position.y - part.size.y / 2}
          width={part.size.x}
          height={part.size.y}
          fill={colour}
          opacity={part.role === "back" ? 0.5 : 1}
          stroke="#1c1410"
          strokeOpacity={0.35}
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
