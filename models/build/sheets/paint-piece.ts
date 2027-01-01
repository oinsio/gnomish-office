import { facingOf } from "../geometry/frame.ts";
import { clamp, mix } from "../geometry/numbers.ts";
import { cross, dot, unit } from "../geometry/vectors.ts";
import type { Chart, Paint, Piece, Shape, Spot, Vector } from "../model-description.ts";
import {
  type FlatTriangle,
  flattenTriangle,
  forEachPixel,
  placeVertices,
} from "./flat-triangle.ts";
import type { PlacedShape, SharedSheet } from "./sheet-jobs.ts";
import { Coverage } from "./spread-edges.ts";

/** На что смотрит кисть: общая картинка и расстояние до соседей, которые дают тень. */
export type PaintingPlace = { canvas: SharedSheet; distanceAround: Shape };

/** Шаг, на котором ищут направление поверхности, если кусок не назвал свой. */
const usualStep = 0.0012;
/** Точки, в которых меряют тень: чем дальше, тем меньше они значат. */
const shadowReach = [0.012, 0.03, 0.065, 0.12, 0.2];
const shadowFade = 0.72;
/** Шаги, на которых видна мелкая и крупная выпуклость. */
const Curvature = { fine: 0.006, broad: 0.022 } as const;
const toByte = 255;

/** Сажает точку с плоского треугольника на настоящую поверхность. */
function settle(shape: Shape, start: Vector, normal: Vector): Vector {
  let [x, y, z] = start;
  for (let attempt = 0; attempt < 4; attempt++) {
    const distance = clamp(shape(x, y, z), -0.012, 0.012);
    if (Math.abs(distance) < 0.0002) break;
    x -= normal[0] * distance;
    y -= normal[1] * distance;
    z -= normal[2] * distance;
  }
  return [x, y, z];
}

/** Меряет выпуклость вокруг точки. На гребнях краска вытерта и светлее, в углублениях темнее. */
function measureCurvature(shape: Shape, [x, y, z]: Vector, facing: Vector) {
  const helper: Vector = Math.abs(facing[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const first: Vector = unit(cross(helper, facing));
  const second: Vector = cross(facing, first);
  const across = (k: Vector, e: number) =>
    shape(x + k[0] * e, y + k[1] * e, z + k[2] * e) +
    shape(x - k[0] * e, y - k[1] * e, z - k[2] * e);
  return (e: number) =>
    clamp(((across(first, e) + across(second, e) - 4 * shape(x, y, z)) / e) * 1.1, -1, 1);
}

/** Насколько точка открыта свету. */
function measureOpenness(shapes: Shape[], [x, y, z]: Vector, facing: Vector): number {
  let shadow = 0;
  let weight = 1;
  let total = 0;
  for (const e of shadowReach) {
    const at: Vector = [x + facing[0] * e, y + facing[1] * e, z + facing[2] * e];
    const distance = Math.min(...shapes.map((shape) => shape(...at)));
    shadow += weight * clamp((e - distance) / e, 0, 1.6);
    total += weight;
    weight *= shadowFade;
  }
  return clamp(1 - (shadow / total) * 1.05);
}

/** Цвет с учётом тени. Сверху светлее, а в тени мягкие вещи теплеют сильнее жёстких. */
function shade({ r, g, b }: Paint, spot: Spot, { soft, dim }: Piece): Vector {
  const open = soft ? mix(0.74, 1, spot.openness) : mix(dim ?? 0.42, 1, spot.openness);
  const light = mix(soft ? 0.93 : 0.84, soft ? 1.03 : 1.07, spot.normal[1] * 0.5 + 0.5) * open;
  return [
    clamp(r * light),
    clamp(g * light * mix(soft ? 0.78 : 0.93, 1, spot.openness)),
    clamp(b * light * mix(soft ? 0.62 : 0.98, 1, spot.openness)),
  ];
}

/** Записывает три доли в три байта точки. */
function write(map: Uint8Array, at: number, [a, b, c]: Vector) {
  map[at * 3] = a * toByte;
  map[at * 3 + 1] = b * toByte;
  map[at * 3 + 2] = c * toByte;
}

/** Рельеф: куда смотрит поверхность относительно плоского треугольника. */
function describeRelief(triangle: FlatTriangle, normal: Vector, facing: Vector): Vector {
  const { across, along } = triangle.directionsFor(normal);
  const scale = 1 / Math.sqrt(Math.max(dot(across, across), dot(along, along), 1e-20));
  const x = dot(facing, across) * scale;
  const y = -dot(facing, along) * scale;
  const z = Math.max(0.05, dot(facing, normal));
  const length = Math.hypot(x, y, z);
  return [(x / length) * 0.5 + 0.5, (y / length) * 0.5 + 0.5, (z / length) * 0.5 + 0.5];
}

/** Закрашивает лоскуты куска на общей картинке. */
export function paintPiece(piece: Piece, shape: PlacedShape, place: PaintingPlace) {
  const { canvas, distanceAround } = place;
  const form = piece.relief || piece.shape;
  const paint: Paint = { r: 0, g: 0, b: 0, rough: 0.7, metal: 0 };
  const spot: Spot = { x: 0, y: 0, z: 0, openness: 1, ridge: 0, wideRidge: 0, normal: [0, 0, 0] };

  /** Узнаёт о точке всё, что нужно краске. */
  function inspect(point: Vector, normal: Vector) {
    [spot.x, spot.y, spot.z] = point;
    const facing: Vector = facingOf(form, point, piece.probe || usualStep);
    // На острой складке направление неверное, там берём направление сетки.
    spot.normal = dot(facing, normal) < 0.05 ? normal : facing;
    const curvature = measureCurvature(form, point, spot.normal);
    spot.ridge = curvature(Curvature.fine);
    spot.wideRidge = curvature(Curvature.broad);
    spot.openness = measureOpenness([distanceAround, form], point, spot.normal);
  }

  function writeMarks(at: number, point: Vector) {
    piece.marks?.(...point).forEach((mark, index) => {
      const map = canvas.marks[Math.floor(index / 3)] as Uint8Array;
      map[at * 3 + (index % 3)] = clamp(mark) * toByte;
    });
  }

  function paintTriangle(triangle: FlatTriangle) {
    forEachPixel(triangle, canvas.size, (at, shares, isInside) => {
      const coverage = isInside ? Coverage.own : Coverage.edge;
      if ((canvas.mask[at] as number) >= coverage) return;
      canvas.mask[at] = coverage;
      const normal: Vector = unit(triangle.normalAt(shares));
      const point = settle(form, triangle.pointAt(shares), normal);
      inspect(point, normal);
      paint.metal = 0;
      paint.rough = 0.7;
      piece.paintSpot(spot, paint);
      write(canvas.color, at, shade(paint, spot, piece));
      writeMarks(at, point);
      write(canvas.surface, at, [
        clamp(mix(0.25, 1, spot.openness)),
        clamp(paint.rough, 0.04, 1),
        clamp(paint.metal),
      ]);
      write(canvas.normal, at, describeRelief(triangle, normal, spot.normal));
    });
  }

  function paintChart(chart: Chart) {
    const places = placeVertices(chart);
    for (const face of chart.faces) {
      const triangle = flattenTriangle(shape, places, face);
      if (triangle) paintTriangle(triangle);
    }
  }

  shape.charts.forEach(paintChart);
}
