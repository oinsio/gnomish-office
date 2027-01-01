import type { Chart, Surface, Vector } from "../model-description.ts";
import type { Patch } from "./patchwork.ts";
import { cross, vectorAt } from "./vectors.ts";

/** Лоскут, у которого ещё нет подробности и места на картинке. */
export type FlatChart = Pick<Chart, "faces" | "verts" | "uv" | "width" | "height">;

/** Повороты лоскута, из которых выбираем самый тесный прямоугольник. */
const turnStep = Math.PI / 24;
/** Новый поворот берём, только если он заметно лучше: так итог не зависит от мелочей. */
const noticeablyBetter = 0.98;

/** Оси плоскости, на которую ложится лоскут. Третья смотрит от поверхности. */
export function axesOf({ direction }: Patch): [Vector, Vector, Vector] {
  const size = Math.hypot(...direction);
  const away: Vector =
    size > 1e-12 ? (direction.map((value) => value / size) as Vector) : [0, 0, 1];
  const side = cross(Math.abs(away[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], away);
  const sideSize = Math.hypot(...side);
  const across = side.map((value) => value / sideSize) as Vector;
  return [across, cross(away, across), away];
}

/** Как далеко вершина лежит вдоль оси. */
export const alongAxis = ({ points }: Surface, vertex: number, axis: Vector): number => {
  const [x, y, z] = vectorAt(points, vertex);
  return x * axis[0] + y * axis[1] + z * axis[2];
};

/** Прямоугольник вокруг точек, повёрнутых на угол. */
function boundsAt(points: [number, number][], angle: number) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const turned = points.map(([u, v]) => [u * cosine - v * sine, u * sine + v * cosine]);
  const sideBounds = (axis: 0 | 1) => {
    let [from, to] = [9, -9];
    for (const point of turned) {
      from = Math.min(from, point[axis] as number);
      to = Math.max(to, point[axis] as number);
    }
    return { from, size: to - from };
  };
  const [horizontal, vertical] = [sideBounds(0), sideBounds(1)];
  const placed = turned.map(
    ([u, v]) =>
      [(u as number) - horizontal.from, (v as number) - vertical.from] as [number, number],
  );
  return { placed, w: horizontal.size, h: vertical.size, area: horizontal.size * vertical.size };
}

/** Кладёт лоскут на плоскость и поворачивает так, чтобы он занял меньше места и лёг на бок. */
export function flattenPatch(surface: Surface, patch: Patch): FlatChart {
  const [across, along] = axesOf(patch);
  const verts = [...new Set(patch.faces.flatMap((face) => vectorAt(surface.triangles, face)))];
  const points = verts.map(
    (vertex) =>
      [alongAxis(surface, vertex, across), alongAxis(surface, vertex, along)] as [number, number],
  );
  let best = boundsAt(points, 0);
  for (let angle = turnStep; angle < Math.PI / 2; angle += turnStep) {
    const bounds = boundsAt(points, angle);
    if (bounds.area < best.area * noticeablyBetter) best = bounds;
  }
  const { placed, w, h } = best;
  if (h <= w) return { faces: patch.faces, verts, uv: placed, width: w, height: h };
  return { faces: patch.faces, verts, uv: placed.map(([u, v]) => [v, w - u]), width: h, height: w };
}
