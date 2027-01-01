import { facingOf } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { scale, subtract } from "../../build/geometry/vectors.ts";
import type { Shape } from "../../build/model-description.ts";
import type { MovePoint } from "../gnomes/figure.ts";
import type { GoggleSeat } from "./goggle-seats.ts";

const { abs, hypot, max, min } = Math;

/** Волосы так далеко от очков их не замечают. */
const farAway = 9;

/**
 * Прижимает волосы там, где сидят очки: под оправой и ремнём они лежат плотно, а рядом снова
 * поднимаются.
 */
export function press({ frame, size, strap, bridge }: GoggleSeat, skull: Shape): MovePoint {
  const line = [
    ...strap.points.filter((_, index) => index % 4 === 0),
    ...[0, 0.02, 0.045].map((x) => bridge([x, 0, 0])),
  ];
  return (point) => {
    const [x, y, z] = [abs(point[0]), point[1], point[2]];
    const { X, Y, Z } = frame.at(x, y, z);
    const toRim = Z > -0.2 ? max(0, hypot(X, Y) - 0.128 * size) : farAway;
    let toLine = farAway;
    for (const [lineX, lineY, lineZ] of line) {
      toLine = min(toLine, hypot(x - lineX, y - lineY, z - lineZ));
    }
    const toGoggles = min(toRim, max(0, toLine - 0.055));
    const allowed = 0.03 + toGoggles * 1.15;
    const height = skull(...point);
    if (height < allowed) return point;
    const facing = facingOf(skull, point, 0.006);
    return subtract(point, scale(facing, (height - allowed) * step(0.5, 0.1, toGoggles)));
  };
}
