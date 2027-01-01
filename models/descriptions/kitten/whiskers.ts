import { createRandom } from "../../build/geometry/noise.ts";
import { add, cross, scale, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { createSpread } from "./fur-strands.ts";

const { cos, PI, sin } = Math;

/** Усы на подушечке: место, подъём и длина. */
const WHISKERS = [
  [0.052, 0.541, 0.2, 0.2],
  [0.068, 0.535, 0.1, 0.23],
  [0.059, 0.527, 0, 0.22],
  [0.076, 0.521, -0.1, 0.2],
  [0.05, 0.52, -0.2, 0.17],
] as const;

/** Волоски над глазом: место, отклонение в сторону и длина. */
const BROW_HAIRS = [
  [0.1, 0.742, 0.25, 0.1],
  [0.122, 0.748, 0.45, 0.12],
  [0.142, 0.745, 0.6, 0.1],
] as const;

/** Волосок: откуда и куда растёт, насколько длинный, провисший и толстый. */
type Hair = { root: Vector; way: Vector; long: number; sag: number; radius: number };

const hairSteps = 7;
/** Волосок трёхгранный. */
const sides = 3;

/** Усы и длинные волоски над глазами: тонкие белые иголки, которые немного провисают. */
export function whiskers() {
  const spread = createSpread(createRandom(9));
  const mesh = {
    points: [] as number[],
    normals: [] as number[],
    uv: [] as number[],
    triangles: [] as number[],
  };

  function addRing({ root, way, long, sag, radius }: Hair, share: number) {
    const bend: Vector = [
      0,
      -sag * share * share + 0.012 * sin(PI * share),
      (-0.05 * share * share * long) / 0.2,
    ];
    const middle = add(root, add(scale(way, long * share), bend));
    const along = unit([way[0], way[1] - 2 * sag * share, way[2]]);
    const aside = unit(cross(along, [0, 1, 0]));
    const up = cross(along, aside);
    for (let corner = 0; corner < sides; corner++) {
      const angle = (corner / sides) * 2 * PI;
      const outward = add(scale(aside, cos(angle)), scale(up, sin(angle)));
      mesh.points.push(...add(middle, scale(outward, radius * (1 - share * 0.93))));
      mesh.normals.push(...outward);
      mesh.uv.push(0.5, 0.5);
    }
  }

  function addHair(hair: Hair) {
    const first = mesh.points.length / 3;
    for (let index = 0; index <= hairSteps; index++) addRing(hair, index / hairSteps);
    for (let index = 0; index < hairSteps; index++) {
      for (let corner = 0; corner < sides; corner++) {
        const a = first + index * sides + corner;
        const b = first + index * sides + ((corner + 1) % sides);
        mesh.triangles.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
  }

  for (const side of [1, -1]) {
    for (const [x, y, up, long] of WHISKERS) {
      addHair({
        root: [side * x, y, 0.425 - (x - 0.05) * 0.7],
        way: unit([side, up, 0.12]),
        long: long * spread(0.92, 1.06),
        sag: 0.03 * spread(0.6, 1.4),
        radius: 0.0021,
      });
    }
    for (const [x, y, out, long] of BROW_HAIRS) {
      addHair({
        root: [side * x, y, 0.335],
        way: unit([side * out, 0.8, 0.5]),
        long,
        sag: 0.004,
        radius: 0.0014,
      });
    }
  }
  return mesh;
}
