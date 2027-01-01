import { expect, test } from "vitest";
import { sphere } from "../geometry/solids.ts";
import type { Piece } from "../model-description.ts";
import { paintPiece } from "./paint-piece.ts";
import { createPieceShaper } from "./shape-piece.ts";
import type { SheetCrew } from "./sheet-crew.ts";
import type { PlacedShape, SheetJob } from "./sheet-jobs.ts";
import { createSheetPainter } from "./sheet-painter.ts";

const ball = (name: string, height: number, changes: Partial<Piece> = {}): Piece => ({
  name,
  node: name,
  shape: sphere([0, height, 0], 0.1),
  min: [-0.13, height - 0.13, -0.13],
  max: [0.13, height + 0.13, 0.13],
  step: 0.02,
  triangleCount: 200,
  paintSpot: (_spot, paint) => Object.assign(paint, { r: 1, g: 0.5, b: 0, rough: 0.3, metal: 1 }),
  ...changes,
});

/** Лепит и красит куски в этом же потоке. */
function paintHere(list: Piece[]) {
  const shaper = createPieceShaper(list, []);
  const crew: SheetCrew = {
    perform: async (jobs: SheetJob[]) =>
      jobs.map((job) => {
        const piece = list[job.piece] as Piece;
        if (job.kind === "shape") return shaper.shape(piece);
        const place = { canvas: job.canvas, distanceAround: shaper.distanceAround(piece) };
        return paintPiece(piece, job.shape as PlacedShape, place) as undefined;
      }),
    dismiss: async () => [],
  };
  const sheet = { size: 128, draftSize: 64, pieces: () => ({ list, around: [] }) };
  return createSheetPainter(sheet, false, crew);
}

const averageOf = (map: Uint8Array, channel: number, isPainted: (at: number) => boolean) => {
  const values = [...map].filter((_, i) => i % 3 === channel && isPainted(Math.floor(i / 3)));
  return values.reduce((a, b) => a + b, 0) / values.length;
};
const isRed = (map: Uint8Array) => (at: number) => (map[at * 3] as number) > 0;

test("краска, шероховатость и металл попадают на свои картинки", async () => {
  const painter = paintHere([ball("Stone", 0)]);
  const { color, surface, normal, marks } = await painter.paint(await painter.shape());
  const painted = isRed(color.color);
  expect(color).toMatchObject({ width: 128, height: 128, channels: 3 });
  const ratio = averageOf(color.color, 1, painted) / averageOf(color.color, 0, painted);
  expect(ratio).toBeCloseTo(0.5, 1);
  expect(averageOf(color.color, 2, painted)).toBe(0);
  expect(averageOf(surface.color, 1, painted)).toBeCloseTo(0.3 * 255, -1);
  expect(averageOf(surface.color, 2, painted)).toBe(255);
  // Незакрашенное место рельефа смотрит прямо от поверхности.
  expect([...normal.color.subarray(-3)]).toEqual([128, 128, 255]);
  expect(marks).toEqual([]);
});

test("приметы окраса лежат по три на картинку", async () => {
  const marks = () => [1, 0, 0.5, 0, 1, 0, 0, 0, 0, 0, 0, 1];
  const painter = paintHere([ball("Stone", 0, { marks })]);
  const painted = await painter.paint(await painter.shape());
  const isPainted = isRed(painted.color.color);
  const averages = painted.marks.map((map) =>
    [0, 1, 2].map((channel) => Math.round(averageOf(map, channel, isPainted))),
  );
  expect(averages).toEqual([
    [255, 0, 127],
    [0, 255, 0],
    [0, 0, 0],
    [0, 0, 255],
  ]);
});

test("сосед затеняет кусок, а сосед из другого набора нет", async () => {
  const brightnessBeside = async (changes: [Partial<Piece>, Partial<Piece>]) => {
    const painter = paintHere([ball("Stone", 0, changes[0]), ball("Hat", 0.19, changes[1])]);
    const { surface } = await painter.paint(await painter.shape());
    // В первом канале записано, насколько точка открыта свету.
    return averageOf(surface.color, 0, (at) => (surface.color[at * 3 + 2] as number) > 0);
  };
  const together = await brightnessBeside([{}, {}]);
  const apart = await brightnessBeside([{ set: "a" }, { set: "b" }]);
  expect(apart - together).toBeGreaterThan(5);
});

test("треугольники, которые целиком внутри соседа, пропадают", () => {
  const inner = ball("Stone", 0);
  const outer = ball("Hat", 0.05, { shape: sphere([0, 0.05, 0], 0.14) });
  const trianglesOf = (changes: Partial<Piece>) => {
    const piece = { ...inner, ...changes };
    return createPieceShaper([piece, outer], []).shape(piece).surface.triangles.length / 3;
  };
  expect(trianglesOf({})).toBeLessThan(trianglesOf({ keep: true }) / 2);
  expect(trianglesOf({ local: true })).toBe(trianglesOf({ keep: true }));
});

test.each([
  ["без шага лепки", { step: undefined }, "у куска Stone нет шага лепки или числа треугольников"],
  ["без поверхности в коробке", { shape: () => 1 }, "кусок Stone пустой"],
])("кусок %s не даёт собрать модель", (_case, changes, message) => {
  const piece = { ...ball("Stone", 0), ...changes } as Piece;
  expect(() => createPieceShaper([piece], []).shape(piece)).toThrow(message);
});

test("невидимый кусок вылеплен, но места на картинке не занимает", async () => {
  const shaped = await paintHere([ball("Stone", 0), ball("Skin", 0.5, { under: true })]).shape();
  expect(
    shaped.map(({ charts, surface }) => [charts.length > 0, surface.triangles.length > 0]),
  ).toEqual([
    [true, true],
    [false, true],
  ]);
});
