import type { FlatChart } from "../geometry/flat-chart.ts";
import { pack } from "../geometry/pack.ts";
import type { Chart, PaintedSheet, Piece, ShapedPiece, Sheet } from "../model-description.ts";
import type { SheetCrew } from "./sheet-crew.ts";
import {
  type PieceShape,
  type PlacedShape,
  pieceAt,
  type SharedSheet,
  type SheetJob,
} from "./sheet-jobs.ts";
import { spreadEdges } from "./spread-edges.ts";

const channels = 3;
/** Двенадцать примет лежат по три на картинку. */
const markMaps = 4;
/** Насколько бережно сжимать картинки: цвет, рельеф и свойства поверхности. */
const Quality = { color: 0.9, normal: 0.92, surface: 0.85 } as const;
/** Точек между лоскутами и насколько краска заходит за их край. */
const Margins = {
  built: { between: 4, spread: 10 },
  draft: { between: 2, spread: 4 },
} as const;
/** На сколько частей делим картинку, чтобы потокам досталось поровну. */
const shareOfSheet = 60;
/** Направление «прямо от поверхности», записанное в байтах. */
const plainRelief = [128, 128, 255];

const sharedBytes = (length: number) => new Uint8Array(new SharedArrayBuffer(length));

function createCanvas(size: number, hasMarks: boolean): SharedSheet {
  const points = size * size;
  const normal = sharedBytes(points * channels);
  for (let at = 0; at < points; at++) normal.set(plainRelief, at * channels);
  return {
    size,
    normal,
    color: sharedBytes(points * channels),
    surface: sharedBytes(points * channels),
    mask: sharedBytes(points),
    marks: hasMarks ? Array.from({ length: markMaps }, () => sharedBytes(points * channels)) : [],
  };
}

/** Насколько подробна картинка на лоскуте. Если кусок не назвал одно число, смотрим в середину. */
function detailOf({ detail = 1 }: Piece, { surface }: PieceShape, { verts }: FlatChart): number {
  if (typeof detail === "number") return detail;
  const middle = (axis: number) =>
    verts.reduce((sum, vertex) => sum + (surface.points[vertex * 3 + axis] as number), 0) /
    verts.length;
  return detail(middle(0), middle(1), middle(2));
}

/** Складывает соседние лоскуты в работы примерно одного размера. */
function splitIntoJobs(index: number, shape: PlacedShape, canvas: SharedSheet) {
  const jobs: { job: SheetJob; area: number }[] = [];
  let charts: Chart[] = [];
  let area = 0;
  function finish() {
    const job: SheetJob = { kind: "paint", piece: index, shape: { ...shape, charts }, canvas };
    if (charts.length > 0) jobs.push({ job, area });
    charts = [];
    area = 0;
  }
  for (const chart of shape.charts) {
    charts.push(chart);
    area += chart.width * chart.height * chart.scale * chart.scale;
    if (area > (canvas.size * canvas.size) / shareOfSheet) finish();
  }
  finish();
  return jobs;
}

/** Лепит и красит куски одной общей картинки. Покраска идёт после лепки, потому что делит её итог. */
export function createSheetPainter(sheet: Sheet, isDraft: boolean, crew: SheetCrew) {
  const { list } = sheet.pieces();
  const size = isDraft ? sheet.draftSize : sheet.size;
  const margins = isDraft ? Margins.draft : Margins.built;

  async function shape(): Promise<ShapedPiece[]> {
    const shapes = await crew.perform(list.map((_, piece) => ({ kind: "shape", piece })));
    const shaped = (shapes as PieceShape[]).map((each, index) => {
      const piece = pieceAt(list, index);
      const charts = piece.under ? [] : each.charts;
      return {
        ...each,
        piece,
        sheetSize: size,
        charts: charts.map((chart) => ({ ...chart, detail: detailOf(piece, each, chart) })),
      };
    });
    const placed = pack(
      shaped.flatMap(({ charts }) => charts),
      size,
      margins.between,
    ).values();
    return shaped.map((each) => ({ ...each, charts: [...placed.take(each.charts.length)] }));
  }

  async function paint(shaped: ShapedPiece[]): Promise<PaintedSheet> {
    const canvas = createCanvas(
      size,
      list.some(({ marks }) => marks),
    );
    const jobs = shaped
      .flatMap(({ surface, normals, charts }, index) =>
        splitIntoJobs(index, { surface, normals, charts }, canvas),
      )
      .sort((a, b) => b.area - a.area);
    await crew.perform(jobs.map(({ job }) => job));
    const { color, normal, surface, marks, mask } = canvas;
    spreadEdges(mask, size, [color, normal, surface, ...marks], margins.spread);
    const picture = (map: Uint8Array, quality: number) =>
      ({ color: map, width: size, height: size, channels, quality }) as const;
    return {
      color: picture(color, Quality.color),
      normal: picture(normal, Quality.normal),
      surface: picture(surface, Quality.surface),
      marks,
    };
  }

  return { shape, paint };
}
