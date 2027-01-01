import { clamp } from "../../build/geometry/numbers.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";
import { stripCount } from "./hair-paint.ts";
import type { HairMesh } from "./strand-mesh.ts";
import { STILL } from "./strands.ts";

const { atan2, sin } = Math;

/** Голова без прядей: сетка и то, куда она смотрит. */
type Cap = { points: ArrayLike<number>; normals: ArrayLike<number>; triangles: ArrayLike<number> };

/** Как раскрашена подложка: чем больше `grain`, тем больше перепад от корня к кончику. */
type Stripes = { aside: (angle: number, height: number) => number; grain: number };
const calmStripes: Stripes = {
  aside: (angle, height) => 0.3 * sin(angle * 2.5 + height * 2),
  grain: 0.12,
};
const livelyStripes: Stripes = {
  aside: (angle, height) => 0.42 * sin(angle * 11 + height * 3),
  grain: 0.36,
};

/**
 * Добавляет к причёске подложку волос. Полосы идут от корней вверх, а цвет берётся из той же текстуры,
 * что у прядей, поэтому перекрашивается вместе с ними. `glow` говорит, насколько светлая подложка видна
 * между прядями, а `calm`, что полосы на ней едва заметны.
 */
export function under(
  mesh: HairMesh,
  { points, normals, triangles }: Cap,
  glow = 0.56,
  calm = true,
) {
  const { aside, grain } = calm ? calmStripes : livelyStripes;
  const base = mesh.points.length / 3;
  for (let at = 0; at < points.length; at += 3) {
    const [x, y, z] = [points[at], points[at + 1], points[at + 2]] as Vector;
    const angle = atan2(x, z + 0.05);
    mesh.points.push(x, y, z);
    mesh.normals.push(normals[at] as number, normals[at + 1] as number, normals[at + 2] as number);
    mesh.uv.push(
      (1.5 + aside(angle, y)) / stripCount,
      0.08 + grain * clamp((y - NECK + 0.2) / 0.9),
    );
    mesh.colors.push(glow, glow, glow, 1);
    mesh.tailShares.push(STILL);
  }
  for (const vertex of Array.from(triangles)) mesh.triangles.push(base + vertex);
}
